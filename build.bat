@echo off
chcp 65001 >nul
cd /d %~dp0
echo [1/3] 安装依赖...
call npm install --no-audit --no-fund
echo [2/3] 打包 Windows 版...
call npm run pack:win
echo [3/3] 压缩 zip...
call npm run zip:win
echo 完成，产物在 dist 文件夹里。
pause
