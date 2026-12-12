import mongoose from 'mongoose';

export async function connectDB(uri = process.env.MONGODB_URI) {
  if (!uri || !uri.trim()) {
    throw new Error(
      'Thiếu biến môi trường MONGODB_URI. Vui lòng tạo file backend/.env từ .env.example và dán chuỗi kết nối MongoDB Atlas.'
    );
  }

  mongoose.set('strictQuery', true);
  await mongoose.connect(uri.trim(), {
    serverSelectionTimeoutMS: 10000,
  });

  return mongoose.connection;
}
