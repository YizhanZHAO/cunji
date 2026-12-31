; 寸记 V1.0 NSIS 安装器（可选择安装文件夹）
; 构建：把 dist/寸记-win32-x64 内容复制到 stage-en（英文路径），再 makensis installer.nsi
Unicode True
!include "MUI2.nsh"
Name "寸记"
OutFile "dist/cunji-setup-1.0.0.exe"
InstallDir "$LOCALAPPDATA\Programs\寸记"
InstallDirRegKey HKCU "Software\寸记" "InstallDir"
RequestExecutionLevel user
SetCompressor zlib
BrandingText "寸记 · 日拱一卒，功不唐捐"
!define MUI_ICON "build/icon.ico"
!define MUI_UNICON "build/icon.ico"
!define MUI_ABORTWARNING
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN "$INSTDIR\寸记.exe"
!define MUI_FINISHPAGE_RUN_TEXT "立即打开寸记"
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "SimpChinese"

Section "寸记" SecMain
  SetOutPath "$INSTDIR"
  File /r "stage-en/*.*"
  Rename "$INSTDIR\cunji.exe" "$INSTDIR\寸记.exe"
  CreateDirectory "$INSTDIR\data"
  WriteUninstaller "$INSTDIR\卸载寸记.exe"
  WriteRegStr HKCU "Software\寸记" "InstallDir" "$INSTDIR"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\寸记" "DisplayName" "寸记"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\寸记" "UninstallString" "$\"$INSTDIR\卸载寸记.exe$\""
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\寸记" "DisplayVersion" "1.0.0"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\寸记" "Publisher" "寸记"
  CreateShortcut "$DESKTOP\寸记.lnk" "$INSTDIR\寸记.exe"
  CreateDirectory "$SMPROGRAMS\寸记"
  CreateShortcut "$SMPROGRAMS\寸记\寸记.lnk" "$INSTDIR\寸记.exe"
  CreateShortcut "$SMPROGRAMS\寸记\卸载寸记.lnk" "$INSTDIR\卸载寸记.exe"
SectionEnd

Section "Uninstall"
  ; 只删程序文件，保留 data 数据文件夹
  RMDir /r "$INSTDIR\locales"
  RMDir /r "$INSTDIR\resources"
  Delete "$INSTDIR\*.exe"
  Delete "$INSTDIR\*.dll"
  Delete "$INSTDIR\*.pak"
  Delete "$INSTDIR\*.bin"
  Delete "$INSTDIR\*.json"
  Delete "$INSTDIR\*.dat"
  Delete "$INSTDIR\LICENSE*"
  Delete "$DESKTOP\寸记.lnk"
  RMDir /r "$SMPROGRAMS\寸记"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\寸记"
  DeleteRegKey HKCU "Software\寸记"
  DetailPrint "已保留数据文件夹：$INSTDIR\data（如需彻底删除请手动删除）"
SectionEnd
