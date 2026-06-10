# Linux 部署指南 (Node.js/Vite 构建)

本项目是一个前端结合部分服务端（如果有）或单页面组件应用。由于基于 Vite 和 React 构建，你可以将最后编译的静态资源部署到任何 Linux 服务器的 Nginx 环境中，或者在一个 Node.js 容器/进程里运行。

## 1. 所需的编程语言及环境

*   **Node.js**: 建议使用 `Node.js 18.x` 或以上版本。
*   **npm 或 yarn 或 pnpm**: 用于管理和安装依赖，推荐使用 npm 即可。
*   **Web 服务器**: 如果这是一个纯客户端单页面应用（SPA），推荐使用 `Nginx`，非常适合轻量、高并发的静态托管。如果你的项目包含自定义后端的全栈服务（例如 `server.ts` Express），那么直接用 Node 环境作为应用服务器即可，Nginx 可以作为反向代理。

## 2. 部署流程

通常我们需要**先在本地或在构建服务器（如 Jenkins/GitLab CI）上执行构建输出**，然后把编译好的产物发送到服务器进行部署。这样可以避免在生产服务器中安装过多的构建依赖和源码。

### 步骤一：安装依赖项

```bash
# 在项目根目录下，执行安装依赖
npm install
```

### 步骤二：构建代码

```bash
# 运行构建指令
npm run build
```

如果是纯前端：这会在项目目录下生成一个 `dist` 文件夹，里面包含了所有的静态资源（HTML、JS、CSS）。
如果是包含服务端全栈：这通常也会生成后端的编译文件（例如 `dist/server.cjs` 或相类文件）。

### 步骤三：传输到 Linux 服务器

你可以使用 `scp` 或通过 rsync 将 `dist` 目录下的所有文件上传到 Linux 服务器的某一个目标目录中（例如 `/var/www/html/chroma-extract`）。

```bash
# 本地传输示例
scp -r ./dist/* username@your_linux_server_ip:/var/www/html/chroma-extract
```

### 步骤四：在服务器上启动应用

#### 场景 1：部署为纯静态网页（使用 Nginx）
绝大多数 React/Vite 前端应用更建议用此方式：

1. 在服务器上配置好 Nginx 配置文件 `/etc/nginx/conf.d/chroma.conf`。
2. 基础配置参考：
```nginx
server {
    listen 80;
    server_name your_domain_or_ip;

    root /var/www/html/chroma-extract;
    index index.html;

    # 重要：对于单页面应用(SPA)，如果路由被框架接管（比如 React Router），需要重定向到 index.html
    location / {
        try_files $uri $uri/ /index.html;
    }
}
```
3. 检查 Nginx 语法并重启：
```bash
sudo nginx -t
sudo systemctl reload nginx
```

#### 场景 2：部署为 Node.js 进程应用（如果你包含 Express Server 或其他后台）
如果项目中需要有后端支持，使用 Node 运行构建产物：

1. 将 `package.json`、`package-lock.json` 和构建后的 `dist` 文件一起传到服务器。
2. 在服务器上安装生产环境依赖 `npm install --production`。
3. 推荐使用 `pm2` 来守护后台进程，确保应用崩溃时能自动重启：
```bash
npm install -g pm2
pm2 start node dist/server.cjs --name "chroma-extract"
```

## 总结

推荐的最佳实践是 **不要** 在生产服务器上直接运行前端的编译构建命令（不耗费服务器的 CPU 和内存资源），而是本地构建好之后，将最终的 `dist` 静态包上传到服务器由 Nginx 进行托管，或者由 Node.js / PM2 服务来负责运行反向代理服务。
