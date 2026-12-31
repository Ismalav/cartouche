; Installateur et désinstallateur de Cartouche, fabriqués par scripts/installateur.cjs.
; Pour l'utilisateur seulement : aucun droit d'administrateur. Les parties (%LOCALAPPDATA%\Cartouche) ne
; sont jamais touchées.
;   /silencieux ou /S  sans fenêtre
;   /maj /pid=N        lancé par l'appli : attend sa fermeture, l'installe et la relance
;   /dossier=CHEMIN    essai : installe là, sans raccourcis ni registre ; toujours en dernier
Unicode true
ManifestDPIAware true
RequestExecutionLevel user
SetCompressor /SOLID lzma

!include MUI2.nsh
!include LogicLib.nsh
!include FileFunc.nsh

!define CLE "Software\Microsoft\Windows\CurrentVersion\Uninstall\Cartouche"
!define HABITUEL "$LOCALAPPDATA\Programs\Cartouche"
!define RETIRER "Retirer Cartouche.exe"
!define SYNCHRONIZE 0x00100000

Name "Cartouche"
OutFile "${SORTIE}"
InstallDir "${HABITUEL}"
BrandingText "Cartouche ${VERSION}"
VIProductVersion "${VERSION}.0"
VIAddVersionKey ProductName "Cartouche"
VIAddVersionKey CompanyName "Ismalav"
VIAddVersionKey LegalCopyright "Ismalav, GPL-3.0"
VIAddVersionKey FileDescription "Cartouche"
VIAddVersionKey FileVersion "${VERSION}"
VIAddVersionKey ProductVersion "${VERSION}"

Var Maj
Var Essai
Var Pid

!define MUI_ICON "..\build\icon.ico"
!define MUI_UNICON "..\build\icon.ico"
!define MUI_WELCOMEFINISHPAGE_BITMAP "cote.bmp"
!define MUI_BGCOLOR 000000
!define MUI_TEXTCOLOR DCD1FF
!define MUI_INSTFILESPAGE_COLORS "DCD1FF 000000"
!define MUI_INSTFILESPAGE_PROGRESSBAR "smooth"
!define MUI_WELCOMEPAGE_TITLE "$(Titre)"
!define MUI_WELCOMEPAGE_TEXT "$(Accueil)"
!define MUI_PAGE_CUSTOMFUNCTION_PRE SauterSiMaj
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_TITLE "$(Pret)"
!define MUI_FINISHPAGE_TEXT "$(OuLeTrouver)"
!define MUI_FINISHPAGE_RUN
!define MUI_FINISHPAGE_RUN_TEXT "$(LancerCartouche)"
!define MUI_FINISHPAGE_RUN_FUNCTION Lancer
!define MUI_PAGE_CUSTOMFUNCTION_PRE SauterSiMaj
!insertmacro MUI_PAGE_FINISH
!define MUI_UNCONFIRMPAGE_TEXT_TOP "$(ToutReste)"
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"
!insertmacro MUI_LANGUAGE "French"

LangString Titre ${LANG_FRENCH} "Installer Cartouche"
LangString Titre ${LANG_ENGLISH} "Install Cartouche"
LangString Accueil ${LANG_FRENCH} "Version ${VERSION}.$\r$\n$\r$\nL'installation prend quelques secondes et ne demande pas les droits d'administrateur.$\r$\n$\r$\nSi Cartouche est déjà là, il est mis à jour et tes runs sont gardées."
LangString Accueil ${LANG_ENGLISH} "Version ${VERSION}.$\r$\n$\r$\nInstalling takes a few seconds and needs no administrator rights.$\r$\n$\r$\nIf Cartouche is already there, it is updated and your runs are kept."
LangString Pret ${LANG_FRENCH} "C'est prêt"
LangString Pret ${LANG_ENGLISH} "Ready"
LangString OuLeTrouver ${LANG_FRENCH} "Tu trouveras Cartouche sur le Bureau et dans le menu Démarrer."
LangString OuLeTrouver ${LANG_ENGLISH} "You will find Cartouche on the Desktop and in the Start menu."
LangString LancerCartouche ${LANG_FRENCH} "Lancer Cartouche"
LangString LancerCartouche ${LANG_ENGLISH} "Start Cartouche"
LangString ToutReste ${LANG_FRENCH} "Tes ROMs, tes runs et tes sauvegardes restent sur ton PC. Tu les retrouveras si tu réinstalles Cartouche."
LangString ToutReste ${LANG_ENGLISH} "Your ROMs, runs and saves stay on your PC. You will find them again if you reinstall Cartouche."
LangString Ouvert ${LANG_FRENCH} "Cartouche est ouvert. Ferme-le, puis recommence."
LangString Ouvert ${LANG_ENGLISH} "Cartouche is open. Close it, then try again."
LangString DejaPris ${LANG_FRENCH} "Le dossier $INSTDIR existe déjà et ne contient pas Cartouche. Déplace-le, puis recommence."
LangString DejaPris ${LANG_ENGLISH} "The folder $INSTDIR already exists and does not contain Cartouche. Move it, then try again."
LangString Rate ${LANG_FRENCH} "L'installation n'a pas pu se terminer. L'ancienne version est toujours là."
LangString Rate ${LANG_ENGLISH} "The installation could not finish. The previous version is still there."

; Montre le souci, sauf en silence, puis arrête avec le code 1.
!macro Abandonner TEXTE
  SetErrorLevel 1
  MessageBox MB_OK|MB_ICONEXCLAMATION "${TEXTE}" /SD IDOK
  Quit
!macroend

; Un programme ouvert ne se laisse pas modifier : c'est ainsi qu'on sait si Cartouche tourne.
!macro VerifierFermeture
  ${If} ${FileExists} "$INSTDIR\Cartouche.exe"
    StrCpy $1 0
    ${Do}
      ClearErrors
      FileOpen $0 "$INSTDIR\Cartouche.exe" a
      ${IfNot} ${Errors}
        FileClose $0
        ${Break}
      ${EndIf}
      ; Pendant une mise à jour, l'appli finit de se fermer : dix secondes au plus.
      ${If} $Maj == 0
      ${OrIf} $1 >= 40
        !insertmacro Abandonner "$(Ouvert)"
      ${EndIf}
      IntOp $1 $1 + 1
      Sleep 250
    ${Loop}
  ${EndIf}
!macroend

!macro LireOption NOM VARIABLE
  ClearErrors
  ${GetOptions} $R0 "/${NOM}" ${VARIABLE}
!macroend

!macro LireSilence
  ${GetParameters} $R0
  !insertmacro LireOption "silencieux" $R1
  ${IfNot} ${Errors}
    SetSilent silent
  ${EndIf}
!macroend

; Tout ce qui suit « /dossier= », la dernière option, avec ou sans guillemets autour. GetOptions ne sait
; pas lire « "/dossier=C:\avec un espace" ».
Function LireDossier
  StrCpy $R2 0
  ${Do}
    StrCpy $R3 $R0 9 $R2
    ${If} $R3 == ""
      Return
    ${EndIf}
    IntOp $R2 $R2 + 1
  ${LoopUntil} $R3 == "/dossier="
  IntOp $R2 $R2 + 8
  StrCpy $INSTDIR $R0 "" $R2
  StrCpy $R3 $INSTDIR 1 -1
  ${If} $R3 == '"'
    StrCpy $INSTDIR $INSTDIR -1
  ${EndIf}
  StrCpy $Essai 1
FunctionEnd

Function .onInit
  StrCpy $Maj 0
  StrCpy $Essai 0
  !insertmacro LireSilence
  !insertmacro LireOption "maj" $R1
  ${IfNot} ${Errors}
    StrCpy $Maj 1
  ${EndIf}
  !insertmacro LireOption "pid=" $Pid
  StrCpy $INSTDIR "${HABITUEL}"
  Call LireDossier
FunctionEnd

Function SauterSiMaj
  ${If} $Maj == 1
    Abort
  ${EndIf}
FunctionEnd

Function Lancer
  SetOutPath "$INSTDIR"
  Exec '"$INSTDIR\Cartouche.exe"'
FunctionEnd

Function AttendreFermeture
  ${If} $Pid != ""
    System::Call 'kernel32::OpenProcess(i ${SYNCHRONIZE}, i 0, i $Pid) p .r0'
    ${If} $0 P<> 0
      System::Call 'kernel32::WaitForSingleObject(p r0, i 30000)'
      System::Call 'kernel32::CloseHandle(p r0)'
    ${EndIf}
  ${EndIf}
FunctionEnd

; La nouvelle version remplace l'ancienne d'un coup : une installation interrompue ne casse rien.
Function Remplacer
  RMDir /r "$INSTDIR.ancien"
  ClearErrors
  ${If} ${FileExists} "$INSTDIR\*.*"
    Rename "$INSTDIR" "$INSTDIR.ancien"
    ${If} ${Errors}
      !insertmacro Abandonner "$(Rate)"
    ${EndIf}
  ${EndIf}
  Rename "$INSTDIR.nouveau" "$INSTDIR"
  ${If} ${Errors}
    Rename "$INSTDIR.ancien" "$INSTDIR"
    !insertmacro Abandonner "$(Rate)"
  ${EndIf}
  RMDir /r "$INSTDIR.ancien"
FunctionEnd

Function Enregistrer
  SetOutPath "$INSTDIR"
  CreateShortcut "$SMPROGRAMS\Cartouche.lnk" "$INSTDIR\Cartouche.exe"
  CreateShortcut "$DESKTOP\Cartouche.lnk" "$INSTDIR\Cartouche.exe"
  WriteRegStr HKCU "${CLE}" DisplayName "Cartouche"
  WriteRegStr HKCU "${CLE}" DisplayVersion "${VERSION}"
  WriteRegStr HKCU "${CLE}" Publisher "Ismalav"
  WriteRegStr HKCU "${CLE}" DisplayIcon "$INSTDIR\Cartouche.exe"
  WriteRegStr HKCU "${CLE}" InstallLocation "$INSTDIR"
  WriteRegStr HKCU "${CLE}" UninstallString '"$INSTDIR\${RETIRER}"'
  WriteRegStr HKCU "${CLE}" QuietUninstallString '"$INSTDIR\${RETIRER}" /S'
  ${GetSize} "$INSTDIR" "/S=0K" $0 $1 $2
  WriteRegDWORD HKCU "${CLE}" EstimatedSize $0
  WriteRegDWORD HKCU "${CLE}" NoModify 1
  WriteRegDWORD HKCU "${CLE}" NoRepair 1
  ; Windows garde les icônes en mémoire : sans cela, l'ancien logo peut rester affiché.
  ${RefreshShellIcons}
FunctionEnd

Section
  Call AttendreFermeture
  !insertmacro VerifierFermeture
  ${If} ${FileExists} "$INSTDIR\*.*"
  ${AndIfNot} ${FileExists} "$INSTDIR\Cartouche.exe"
    !insertmacro Abandonner "$(DejaPris)"
  ${EndIf}
  RMDir /r "$INSTDIR.nouveau"
  ClearErrors
  SetOutPath "$INSTDIR.nouveau"
  File /r "${APPLI}\*.*"
  WriteUninstaller "$INSTDIR.nouveau\${RETIRER}"
  ${If} ${Errors}
    !insertmacro Abandonner "$(Rate)"
  ${EndIf}
  SetOutPath "$TEMP" ; un dossier ouvert ne se renomme pas
  Call Remplacer
  ${If} $Essai == 0
    Call Enregistrer
  ${EndIf}
  ${If} $Maj == 1
    SetAutoClose true
    Call Lancer
  ${EndIf}
SectionEnd

Function un.onInit
  StrCpy $Maj 0
  !insertmacro LireSilence
FunctionEnd

Section Uninstall
  !insertmacro VerifierFermeture
  SetOutPath "$TEMP"
  ; On n'efface qu'un dossier où Cartouche est vraiment installé.
  ${If} ${FileExists} "$INSTDIR\Cartouche.exe"
    RMDir /r "$INSTDIR"
  ${EndIf}
  ${If} $INSTDIR == "${HABITUEL}"
    Delete "$SMPROGRAMS\Cartouche.lnk"
    Delete "$DESKTOP\Cartouche.lnk"
    DeleteRegKey HKCU "${CLE}"
  ${EndIf}
SectionEnd
