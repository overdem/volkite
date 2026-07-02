import { S3Client, GetObjectCommand, PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

function getR2Client(): S3Client | null {
  const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY } = process.env;
  if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY) return null;
  return new S3Client({
    region: 'auto',
    endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: R2_ACCESS_KEY_ID,
      secretAccessKey: R2_SECRET_ACCESS_KEY,
    },
  });
}

// 15 dakikalık indirme URL'i
export async function signedDownloadUrl(key: string): Promise<string | null> {
  const client = getR2Client();
  const bucket = process.env.R2_BUCKET;
  if (!client || !bucket) return null;
  try {
    return await getSignedUrl(
      client,
      new GetObjectCommand({ Bucket: bucket, Key: key }),
      { expiresIn: 900 }
    );
  } catch {
    return null;
  }
}

// 10 dakikalık upload URL'i (admin medya yüklemesi için)
export async function signedUploadUrl(key: string, contentType: string): Promise<string | null> {
  const client = getR2Client();
  const bucket = process.env.R2_BUCKET;
  if (!client || !bucket) return null;
  try {
    return await getSignedUrl(
      client,
      new PutObjectCommand({ Bucket: bucket, Key: key, ContentType: contentType }),
      { expiresIn: 600 }
    );
  } catch {
    return null;
  }
}

// R2'den nesneyi Buffer olarak indir (filigran üretimi için)
export async function getObjectBuffer(key: string): Promise<Buffer | null> {
  const client = getR2Client();
  const bucket = process.env.R2_BUCKET;
  if (!client || !bucket) return null;
  try {
    const out = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
    if (!out.Body) return null;
    const chunks: Uint8Array[] = [];
    for await (const chunk of out.Body as AsyncIterable<Uint8Array>) {
      chunks.push(chunk);
    }
    return Buffer.concat(chunks);
  } catch (err) {
    console.error('R2 getObject failed:', err);
    return null;
  }
}

// Sunucu üzerinden doğrudan R2'ye yükle (CORS gerekmez)
export async function uploadObject(
  key: string,
  body: ArrayBuffer | Uint8Array | Buffer,
  contentType: string
): Promise<boolean> {
  const client = getR2Client();
  const bucket = process.env.R2_BUCKET;
  if (!client || !bucket) return false;
  try {
    const buf = body instanceof Buffer ? body : Buffer.from(body as ArrayBuffer);
    await client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: buf,
        ContentType: contentType,
      })
    );
    return true;
  } catch (err) {
    console.error('R2 upload failed:', err);
    return false;
  }
}

export async function deleteObject(key: string): Promise<boolean> {
  const client = getR2Client();
  const bucket = process.env.R2_BUCKET;
  if (!client || !bucket) return false;
  try {
    await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
    return true;
  } catch {
    return false;
  }
}

// students/<studentId>/<uuid>.<ext>
export function buildMediaKey(studentId: string, filename: string): string {
  const ext = filename.includes('.') ? filename.split('.').pop()!.toLowerCase() : 'bin';
  const uuid = crypto.randomUUID();
  return `students/${studentId}/${uuid}.${ext}`;
}

// Public medya URL'i (galeri/blog). R2 public domaini tanımlıysa onu kullanır,
// değilse aynı origindeki /api/media proxy'sine düşer (public bucket gerekmez).
export function publicUrl(key: string | null | undefined): string | null {
  if (!key) return null;
  const base = process.env.NEXT_PUBLIC_R2_PUBLIC_URL;
  if (base) {
    const b = base.startsWith('http') ? base.replace(/\/$/, '') : `https://${base.replace(/\/$/, '')}`;
    return `${b}/${key}`;
  }
  return `/api/media/${key.split('/').map(encodeURIComponent).join('/')}`;
}

// gallery/<albumId>/<uuid>.<ext>
export function buildGalleryKey(albumId: string, filename: string): string {
  const ext = filename.includes('.') ? filename.split('.').pop()!.toLowerCase() : 'bin';
  return `gallery/${albumId}/${crypto.randomUUID()}.${ext}`;
}

// blog/<postId>/<uuid>.<ext>
export function buildBlogKey(postId: string, filename: string): string {
  const ext = filename.includes('.') ? filename.split('.').pop()!.toLowerCase() : 'bin';
  return `blog/${postId}/${crypto.randomUUID()}.${ext}`;
}

export function r2Configured(): boolean {
  return !!(
    process.env.R2_ACCOUNT_ID &&
    process.env.R2_ACCESS_KEY_ID &&
    process.env.R2_SECRET_ACCESS_KEY &&
    process.env.R2_BUCKET
  );
}
