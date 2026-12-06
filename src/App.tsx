import React, { useEffect } from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { AppRoutes } from './routes/AppRoutes';
import { ConfirmHost, ToastViewport } from './components/ui/feedback';
import { useAuthStore } from './store/useAuthStore';
import { useRealtimeConnection } from './hooks/useRealtime';
import { usePublicConfigStore } from './services/config.service';

export const App: React.FC = () => {
  // Xác nhận lại session cục bộ với backend khi mở ứng dụng (tài khoản có thể đã bị khoá/xoá từ lần trước)
  useEffect(() => {
    void useAuthStore.getState().bootstrap();
    // Phí bốc xếp, tiền cọc và các giới hạn nghiệp vụ lấy từ BE, không tự đoán trên web
    void usePublicConfigStore.getState().loadConfig();
  }, []);

  // Thông báo thời gian thực (SignalR): kết nối khi đã đăng nhập, ngắt khi đăng xuất
  useRealtimeConnection();

  return <RouterProvider router={router} />;
};

// Data router (một route bọc AppRoutes) để trang đặt xe dùng được useBlocker cho MSG06
const router = createBrowserRouter([
  {
    path: '*',
    element: (
      <>
        <AppRoutes />
        <ToastViewport />
        <ConfirmHost />
      </>
    ),
  },
]);

export default App;
