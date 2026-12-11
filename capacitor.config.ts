import type { CapacitorConfig } from '@capacitor/cli';

/** Android 앱 포장 설정 (15장). 웹 빌드 결과(dist)를 앱 안에 넣는다 */
const config: CapacitorConfig = {
  appId: 'com.nutcracker.game',
  appName: '너트 크래커',
  webDir: 'dist',
  plugins: {
    // 상태바·내비게이션 바 영역은 앱이 비켜서 그림 (노치·상태바 안전 영역, 2장)
    SystemBars: { insetsHandling: 'native' },
  },
};

export default config;
