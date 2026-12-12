import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { connectDB } from './config/db.js';
import apiRoutes from './routes/index.js';
import { errorHandler } from './middlewares/errorHandler.js';

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.use('/api', apiRoutes);

app.use((_req, res) => {
  res.status(404).json({
    success: false,
    message: 'Đường dẫn API không tồn tại.',
  });
});

app.use(errorHandler);

async function bootstrap() {
  await connectDB();
  console.log('[DB] Đã kết nối MongoDB Atlas thành công.');

  app.listen(PORT, () => {
    console.log(`[API] Hospital Kiosk Backend đang chạy tại http://localhost:${PORT}`);
  });
}

bootstrap().catch((error) => {
  console.error('[Startup Failed]', error.message);
  process.exit(1);
});
