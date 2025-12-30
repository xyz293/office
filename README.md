# IPNGas-onlyoffice

OnlyOffice

## 包的发布和管理

### 1. 包上传服务器

    上传npm包地址：http://192.168.79.103:8081/repository/npm-private/
    账号：admin
    密码：admin123

### 2. 发布包前需注意

    包名：私服的包名需要以@开头（@开头是属于作用域包，如果不使用作用域包，那么使用npm-group请求获取包会出现获取失败的问题）。
    版本号：发布包前需要调整版本号，保证当前发布的版本号没有被发布过。否则会报错：You cannot publish over previously published versions

### 3. npm 包相关命令

**重要说明：** Nexus Repository Manager 不支持 `npm login` 命令，因为 Nexus 使用 BASIC 认证而不是 CouchDB 风格的认证。认证信息需要在 `.npmrc` 文件中配置。

**发布npm包：**
```bash
# 方式一：使用脚本命令（推荐）
npm run publish:private

# 方式二：直接使用命令
npm publish --registry=http://192.168.79.103:8081/repository/npm-private/
```

**删除npm包：**
```bash
npm unpublish --registry=http://192.168.79.103:8081/repository/npm-private/ <packageName>@<version>
```

**废弃npm包：**
```bash
npm deprecate --registry=http://192.168.79.103:8081/repository/npm-private/ <packageName>@"<version-range>" "说明"
```

### 4. 认证配置（重要）

**为什么 `npm login` 不工作？**

Nexus Repository Manager 使用 BASIC HTTP 认证，而 `npm login` 命令使用的是 CouchDB 风格的认证（PUT /-/user/org.couchdb.user:username），这两种认证方式不兼容。

**正确的配置方式：**
执行：
`vim ~/.npmrc`

更改 `.npmrc` 文件配置：
```ini
//192.168.79.103:8081/repository/npm-private/:_auth=$(echo -n 'admin:admin123' | base64)
registry=http://192.168.79.103:8081/repository/npm-group/
```

**重要：** npm 10.x 版本要求认证配置必须使用作用域格式（`//host:port/path/:_auth`），而不是简单的 `_auth`。

其中 `//192.168.79.103:8081/repository/npm-private/:_auth` 的值是 `用户名:密码` 的 base64 编码。

**如果密码更改，需要更新认证信息：**

**Windows PowerShell:**
```powershell
[Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes("用户名:密码"))
```

**注意：** 不要使用 `npm login` 命令，因为：
1. Nexus Repository Manager 不支持 CouchDB 风格的认证
2. npm 10.x 版本会检查配置格式，如果格式不正确会报错
3. 直接在 `.npmrc` 中配置认证信息即可

**验证配置：**
配置完成后，可以直接发布包，无需执行 `npm login`：
```bash
npm run publish:private
```

## 包的使用

### 1. 包下载需要配置（用npm-group地址）

    将本地npm地址修改为私服地址： http://192.168.79.103:8081/repository/npm-group
    这个地址，无论是npm公共包还是私有包，都能下载。

### 2. 包的安装

    npm install  @tz/ipngas-onlyoffice --registry http://192.168.79.103:8081/repository/npm-group
    
    yarn add @tz/ipngas-onlyoffice --registry http://192.168.79.103:8081/repository/npm-group

### 3. 使用举例

#### 基本使用

```tsx
import { OnlyOffice } from '@tz/ipngas-onlyoffice';
import "@tz/ipngas-onlyoffice/dist/index.css";

function App() {
  return (
    <div style={{ height: '100vh' }}>
      <OnlyOffice />
    </div>
  );
}
```

#### 功能说明

OnlyOffice 组件提供了完整的文档编辑功能：

- **支持的文件格式**：
  - Word: `.docx`, `.doc`
  - Excel: `.xlsx`, `.xls`
  - PowerPoint: `.pptx`, `.ppt`

- **主要功能**：
  - 📤 上传文档：支持上传本地文档进行编辑
  - 📄 新建文档：快速创建新的 Word 文档
  - 💾 导出文档：将编辑后的文档导出下载
  - 🔒 只读/编辑模式：切换文档的编辑权限
  - 📝 在线编辑：完整的 OnlyOffice 在线编辑功能


