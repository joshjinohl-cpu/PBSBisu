import { v2 as cloudinary } from 'cloudinary';
import { NextResponse } from 'next/server';
import { requireApiUser } from '@/lib/apiAuth';

cloudinary.config({
  cloud_name: process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY, // Idagdag ito sa .env
  api_secret: process.env.CLOUDINARY_API_SECRET, // Idagdag ito sa .env
});

export async function POST(request) {
  try { await requireApiUser(request, ['admin','staff']); }
  catch(error) { return NextResponse.json({error:error.message},{status:error.status||500}); }
  const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    return NextResponse.json(
      { error: "Missing Cloudinary credentials. Please add NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET to .env.local." }, 
      { status: 500 }
    );
  }

  const { imageUrl } = await request.json();
  
  // Kunin ang Public ID mula sa URL (e.g., "products/v12345/image_name")
  const splitUrl = imageUrl.split('/');
  const lastPart = splitUrl[splitUrl.length - 1];
  const publicId = lastPart.split('.')[0]; 

  try {
    await cloudinary.uploader.destroy(publicId);
    return NextResponse.json({ message: "Deleted" });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
