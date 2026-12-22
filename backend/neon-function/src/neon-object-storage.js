import { createHash, createHmac } from "node:crypto";

const DEFAULT_BUCKET = "player-assets";

function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

function hmac(key, value, encoding) {
  const digest = createHmac("sha256", key).update(value);
  return encoding ? digest.digest(encoding) : digest.digest();
}

function awsEncode(value) {
  return encodeURIComponent(value).replace(/[!'()*]/g, (character) =>
    "%" + character.charCodeAt(0).toString(16).toUpperCase()
  );
}

function objectPath(endpointPath, bucket, key) {
  const suffix = key.split("/").map(awsEncode).join("/");
  return (endpointPath || "") + "/" + awsEncode(bucket) + "/" + suffix;
}

/**
 * Minimal SigV4 S3 client for Neon Object Storage.
 * Credentials are read only by the Neon Function process and are never returned
 * to the browser. Objects use path-style addressing as required by Neon.
 */
export function createNeonObjectStorage(env, fetcher = fetch) {
  const endpointValue = String(env.AWS_ENDPOINT_URL_S3 ?? "").trim();
  const region = String(env.AWS_REGION ?? "").trim();
  const accessKeyId = String(env.AWS_ACCESS_KEY_ID ?? "").trim();
  const secretAccessKey = String(env.AWS_SECRET_ACCESS_KEY ?? "").trim();
  if (!endpointValue || !region || !accessKeyId || !secretAccessKey) {
    throw new Error("Neon Object Storage credentials are not configured.");
  }

  const endpoint = new URL(endpointValue);
  if (endpoint.protocol !== "https:" || endpoint.search || endpoint.hash ||
      endpoint.username || endpoint.password) {
    throw new Error("Neon Object Storage endpoint must be a clean HTTPS URL.");
  }

  const endpointPath = endpoint.pathname === "/"
    ? ""
    : endpoint.pathname.replace(/\/+$/, "");
  const bucket = DEFAULT_BUCKET;

  async function request(method, key, body, contentType = "application/octet-stream") {
    if (!/^[0-9a-f-]{36}$/i.test(key)) {
      throw new Error("Object key is invalid.");
    }
    const now = new Date();
    const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
    const dateStamp = amzDate.slice(0, 8);
    const payloadHash = sha256(body ?? new Uint8Array());
    const canonicalUri = objectPath(endpointPath, bucket, key);
    const canonicalHeaders =
      "content-type:" + contentType.trim() + "\n" +
      "host:" + endpoint.host + "\n" +
      "x-amz-content-sha256:" + payloadHash + "\n" +
      "x-amz-date:" + amzDate + "\n";
    const signedHeaders = "content-type;host;x-amz-content-sha256;x-amz-date";
    const canonicalRequest = [
      method,
      canonicalUri,
      "",
      canonicalHeaders,
      signedHeaders,
      payloadHash
    ].join("\n");
    const scope = dateStamp + "/" + region + "/s3/aws4_request";
    const stringToSign = [
      "AWS4-HMAC-SHA256",
      amzDate,
      scope,
      sha256(canonicalRequest)
    ].join("\n");
    const dateKey = hmac("AWS4" + secretAccessKey, dateStamp);
    const regionKey = hmac(dateKey, region);
    const serviceKey = hmac(regionKey, "s3");
    const signingKey = hmac(serviceKey, "aws4_request");
    const signature = hmac(signingKey, stringToSign, "hex");
    const authorization =
      "AWS4-HMAC-SHA256 Credential=" + accessKeyId + "/" + scope +
      ", SignedHeaders=" + signedHeaders + ", Signature=" + signature;

    const url = new URL(endpoint.origin + canonicalUri);
    const response = await fetcher(url, {
      method,
      headers: {
        authorization,
        "content-type": contentType,
        "x-amz-content-sha256": payloadHash,
        "x-amz-date": amzDate
      },
      ...(body === null ? {} : { body })
    });
    if (method === "DELETE" && response.status === 404) return;
    if (!response.ok) {
      throw new Error("Neon Object Storage request failed with status " + response.status + ".");
    }
    return response;
  }

  return Object.freeze({
    async put(key, bytes, contentType) {
      const body = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
      await request("PUT", key, body, contentType);
    },
    async get(key) {
      const response = await request("GET", key, null);
      return new Uint8Array(await response.arrayBuffer());
    },
    async delete(key) {
      await request("DELETE", key, null);
    }
  });
}
