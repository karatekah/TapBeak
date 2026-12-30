!include "FileFunc.nsh"
!include "LogicLib.nsh"
!include "WordFunc.nsh"

; Automatic updates start at will-quit. Wait for Windows to release the application.
!macro WaitForTapBeak
  ${GetParameters} $0
  ClearErrors
  ${GetOptions} $0 "/UPDATE=" $1
  ${IfNot} ${Errors}
    System::Call 'kernel32::OpenProcess(i 0x00100000, i 0, i r1) p.r2 ?e'
    Pop $3
    ${If} $2 != 0
      System::Call 'kernel32::WaitForSingleObject(p r2, i 60000) i.r3'
      System::Call 'kernel32::CloseHandle(p r2)'
      ${If} $3 != 0
        Abort
      ${EndIf}
    ${ElseIf} $3 != 87
      ; ERROR_INVALID_PARAMETER is expected if the process already exited.
      Abort
    ${EndIf}

    ; A manual upgrade or uninstall may have taken place since the check.
    ${GetFileVersion} "$INSTDIR\TapBeak.exe" $0
    ${If} ${Errors}
      Abort
    ${EndIf}
    ${VersionCompare} "$0" "${VERSION}.0" $1
    ${If} $1 != 2
      Abort
    ${EndIf}
  ${EndIf}
  ClearErrors
!macroend
