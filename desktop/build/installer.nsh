; Mahorat: additions to the electron-builder NSIS installer (one-click, per user, no admin rights).
; Uninstalling keeps the learner's progress, settings and saved API key unless the learner asks to
; delete them. Updates (the old uninstaller runs with --updated) and silent uninstalls (/S) never ask
; and never delete anything.

!macro customUnInit
  Var /GLOBAL mahoratWipeData
  StrCpy $mahoratWipeData "0"
  ${ifNot} ${isUpdated}
    ClearErrors
    ${GetParameters} $R0
    ${GetOptions} $R0 "/S" $R1
    ${if} ${Errors}
      ; A person started the uninstaller: ask, with "No" as the default answer.
      StrCpy $R3 "0"
      ${if} ${Silent}
        StrCpy $R3 "1"
        SetSilent normal
      ${endif}
      StrCpy $R2 "Mahoratdagi natijalaringiz, sozlamalaringiz va saqlangan API kalitingiz ham oʻchirilsinmi?$\r$\n“Yoʻq” desangiz, ular shu kompyuterda qoladi: Mahoratni qayta oʻrnatsangiz, toʻxtagan joyingizdan davom etasiz.$\r$\n$\r$\nAlso delete your Mahorat progress, settings and saved API key?$\r$\nChoose “No” to keep them on this computer, so a reinstall continues where you stopped."
      ${if} $LANGUAGE == 1049
        StrCpy $R2 "Mahoratdagi natijalaringiz, sozlamalaringiz va saqlangan API kalitingiz ham oʻchirilsinmi?$\r$\n“Yoʻq” desangiz, ular shu kompyuterda qoladi: Mahoratni qayta oʻrnatsangiz, toʻxtagan joyingizdan davom etasiz.$\r$\n$\r$\nУдалить также ваш прогресс в Mahorat, настройки и сохранённый API-ключ?$\r$\nВыберите «Нет», чтобы оставить их на этом компьютере: после переустановки обучение продолжится с того же места."
      ${endif}
      MessageBox MB_YESNO|MB_ICONQUESTION|MB_DEFBUTTON2 "$R2" /SD IDNO IDNO mahorat_keep_data
        StrCpy $mahoratWipeData "1"
      mahorat_keep_data:
      ${if} $R3 == "1"
        SetSilent silent
      ${endif}
    ${endif}
  ${endif}
!macroend

!macro customUnInstall
  ${if} $mahoratWipeData == "1"
    ; Electron keeps all app data per user, in %APPDATA%\<productName>; the updater keeps its downloads in %LOCALAPPDATA%.
    SetShellVarContext current
    RMDir /r "$APPDATA\Mahorat"
    RMDir /r "$LOCALAPPDATA\mahorat-desktop-updater"
  ${endif}
!macroend
