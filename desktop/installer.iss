; FeestDisplay Windows installer (Inno Setup 6).
; Build the app first (desktop/dist/FeestDisplay.exe, see desktop/README.md), then:
;   ISCC.exe desktop\installer.iss                      -> desktop\dist\FeestDisplay-Setup-1.0.0.exe
;   ISCC.exe /DAppVersion=1.2.0 desktop\installer.iss   -> another version
; Installs for the current user only: no administrator rights and no install-mode question.

#ifndef AppVersion
  #define AppVersion "1.0.0"
#endif

[Setup]
AppId={{6B0E4C9A-3F2D-4E7B-9A51-5C2B7D8E1F40}
AppName=FeestDisplay
AppVersion={#AppVersion}
AppVerName=FeestDisplay {#AppVersion}
AppPublisher=CodeAura
AppPublisherURL=https://github.com/CodeAura/FeestDisplay
AppSupportURL=https://github.com/CodeAura/FeestDisplay
VersionInfoVersion={#AppVersion}
DefaultDirName={autopf}\FeestDisplay
DefaultGroupName=FeestDisplay
DisableProgramGroupPage=yes
UsePreviousGroup=no
PrivilegesRequired=lowest
OutputDir=dist
OutputBaseFilename=FeestDisplay-Setup-{#AppVersion}
SetupIconFile=icon.ico
UninstallDisplayIcon={app}\FeestDisplay.exe
UninstallDisplayName=FeestDisplay
WizardStyle=modern
; Dutch or English from the Windows language; the language question only for other languages.
ShowLanguageDialog=auto
WizardSmallImageFile=wizard-small.bmp
WizardImageFile=wizard-large.bmp
Compression=lzma2/max
SolidCompression=yes
CloseApplications=force
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
LicenseFile=..\LICENSE

[Languages]
Name: "dutch"; MessagesFile: "compiler:Languages\Dutch.isl"
Name: "english"; MessagesFile: "compiler:Default.isl"

[CustomMessages]
dutch.RemoveData=Ook je FeestDisplay-instellingen en Spotify-login op deze PC verwijderen?
english.RemoveData=Also remove your FeestDisplay settings and Spotify login from this PC?

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"

[Files]
Source: "dist\FeestDisplay.exe"; DestDir: "{app}"; Flags: ignoreversion
; Until 4.6 the app was called SpotiParty: its updater starts SpotiParty.exe again after this setup, and shortcuts
; you pinned yourself point there. So where that file exists, it becomes the new version too.
Source: "dist\FeestDisplay.exe"; DestDir: "{app}"; DestName: "SpotiParty.exe"; Flags: ignoreversion; Check: OldExe

[InstallDelete]
Type: files; Name: "{autoprograms}\SpotiParty\*.lnk"
Type: dirifempty; Name: "{autoprograms}\SpotiParty"
Type: files; Name: "{autodesktop}\SpotiParty.lnk"

[Icons]
Name: "{group}\FeestDisplay"; Filename: "{app}\FeestDisplay.exe"
Name: "{group}\{cm:UninstallProgram,FeestDisplay}"; Filename: "{uninstallexe}"
Name: "{autodesktop}\FeestDisplay"; Filename: "{app}\FeestDisplay.exe"; Tasks: desktopicon

[Run]
Filename: "{app}\FeestDisplay.exe"; Description: "{cm:LaunchProgram,FeestDisplay}"; Flags: nowait postinstall skipifsilent

[UninstallRun]
; Stop a running FeestDisplay and its app window before the files are removed.
Filename: "{sys}\taskkill.exe"; Parameters: "/F /IM FeestDisplay.exe /IM SpotiParty.exe"; Flags: runhidden; RunOnceId: "StopFeestDisplay"

[Code]
function OldExe: Boolean;
begin
  Result := FileExists(ExpandConstant('{app}\SpotiParty.exe'));
end;

// The settings folder: one from before 5.0 keeps the app's old name.
function DataFolder: String;
begin
  Result := ExpandConstant('{localappdata}\FeestDisplay');
  if not DirExists(Result) then
    Result := ExpandConstant('{localappdata}\SpotiParty');
end;

procedure CurUninstallStepChanged(CurUninstallStep: TUninstallStep);
begin
  if (CurUninstallStep = usPostUninstall) and DirExists(DataFolder) then
    // A silent uninstall keeps the data; otherwise the user chooses (No is the default).
    if (not UninstallSilent) and
       (MsgBox(CustomMessage('RemoveData'), mbConfirmation, MB_YESNO or MB_DEFBUTTON2) = IDYES) then
      DelTree(DataFolder, True, True, True);
end;
