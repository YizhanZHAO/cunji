# 把寸记上传到 GitHub（零基础说明）

仓库名就叫「寸记」；GitHub 仓库名可以用中文，也可以填 `cunji`（地址更好记），
README 标题已经是「寸记」。公开（Public，任何人可见）还是私有（Private，只有你可见）
自己选：只想自己备份和自动打包 APK，选私有也完全可以，Actions 照样能跑。
但想用 GitHub Pages 给手机做「添加到主屏幕」（见 `PWA.md`），
免费档需要仓库公开（Public）：任何人能打开空白寸记网页，但看不到你的数据，
数据只存在各自设备本地。私有仓库开 Pages 需要 GitHub 付费套餐，
或改用 Cloudflare Pages / Netlify 等免费静态托管。

先把 `寸记-源码.zip` 解压到一个文件夹，下面两种方法选一种。

## 方法一：网页上传（不用装任何软件）

1. 打开 github.com 登录，右上角 **+** → **New repository**。
2. Repository name 填 `cunji`（或「寸记」），选 Public 或 Private，
   **不要**勾选 Add a README file，点 **Create repository**。
3. 新页面里点 **uploading an existing file**（或 Add file → Upload files）。
4. 把解压后文件夹里的**所有文件和文件夹**拖进上传区
   （注意：拖里面的内容，不要把最外层文件夹整个拖进去，否则会多套一层）。
5. 等上传完，点 **Commit changes**。
6. 打开仓库的 **Actions** 页，「构建安卓 APK」会自动开始；
   变绿后点进去，底部 **Artifacts** 下载 APK。以后改了代码再上传，都会自动重新构建。

缺点：文件多时网页上传较慢；以后每次更新都要手动传。

## 方法二：Git 命令推送（以后更新方便）

先装 Git（git-scm.com，一路下一步）。在解压后的文件夹空白处右键打开终端，依次运行
（把 `你的用户名` 换成你的 GitHub 用户名，仓库名按你建的填）：

```bash
git init
git add .
git commit -m "寸记 V1.0"
git branch -M main
git remote add origin https://github.com/你的用户名/cunji.git
git push -u origin main
```

第一次 push 会弹出浏览器让你登录 GitHub 授权，照提示走完即可。
以后改完代码，三条命令更新：

```bash
git add .
git commit -m "说明改了什么"
git push
```

注意：先在 GitHub 网页建好同名空仓库（方法一第 1–2 步），再运行上面的命令。

## 上传前放心检查

- 源码包里没有 `node_modules`、`dist`、exe/zip 大文件，也没有你的个人数据
  （`.gitignore` 已把这些排除；数据文件 `data/` 永不入库）。
- 仓库主页就是 README 里的寸记介绍；截图以后放 `docs/screenshots/` 再在 README 里取消注释。
