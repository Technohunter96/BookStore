// Cloudflare R2 (S3-compatible) storage for uploaded book covers.
// Render's disk is wiped on every restart/deploy, so uploads must not be written to the local filesystem.

import crypto from "crypto"
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3"

const PREFIX = "bookstore/uploads"

let client

function getClient() {
  const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY } = process.env
  if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY) {
    throw new Error("R2 credentials are not configured")
  }
  if (!client) {
    client = new S3Client({
      region: "auto",
      endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: { accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY },
    })
  }
  return client
}

// Uploads a file buffer and returns its public URL.
export async function uploadToR2(buffer, contentType, extension) {
  const { R2_BUCKET_NAME, R2_PUBLIC_URL } = process.env
  if (!R2_BUCKET_NAME || !R2_PUBLIC_URL) throw new Error("R2 bucket is not configured")

  const key = `${PREFIX}/${Date.now()}-${crypto.randomBytes(4).toString("hex")}${extension}`
  await getClient().send(
    new PutObjectCommand({ Bucket: R2_BUCKET_NAME, Key: key, Body: buffer, ContentType: contentType })
  )
  return `${R2_PUBLIC_URL.replace(/\/$/, "")}/${key}`
}
