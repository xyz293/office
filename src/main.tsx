import {StrictMode} from 'react'
import {createRoot} from 'react-dom/client'
import './index.css'
import Demos from './demos'
import {ConfigProvider} from "antd";
import zhCN from "antd/lib/locale/zh_CN";

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ConfigProvider
      locale={zhCN}
      theme={{
        token: {
          colorPrimary: '#409EFF',
          colorBorder: '#DDE0EE',
        },
        components: {
          Button: {
            colorPrimary: '#409EFF',
            colorPrimaryHover: `#53A8FF`,
            colorPrimaryActive: `#53A8FF`,
          },
          Divider: {
            colorSplit: '#DDE0EE',
          },
        },
      }}
    >
      <Demos/>
    </ConfigProvider>
  </StrictMode>
);
