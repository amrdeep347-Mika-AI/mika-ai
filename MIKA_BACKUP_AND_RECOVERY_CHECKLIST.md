# Mika AI — Database Backup & Recovery Verification Checklist (Windows PowerShell 5.1)

**Project:** `ppytyvmaswvvhsxtpwqd` (`ap-south-1`, PostgreSQL `17.6.1.141`)  
**Target Shell:** **Windows PowerShell 5.1 (`powershell.exe`)**  
**PostgreSQL Client Tools Verified:** `pg_dump`, `pg_restore`, `psql`, `createdb`, `initdb`, `pg_ctl` (`17.12`)  
**Archive Target Directory:** `D:\backups\mika-ai` *(protected recursive NTFS ACLs; outside Git; never commit)*

---

## Step 1 — Audit Existing ACLs Recursively, Harden Safely & Report ACL State

1. Audits existing NTFS ACLs (`Allow` and `Deny` rules) recursively across `D:\backups\mika-ai` and any pre-existing child folders/files **before** changing anything.
2. Preserves legitimate administrative principals (`$currentAccount`, `NT AUTHORITY\SYSTEM` [`*S-1-5-18`], `BUILTIN\Administrators` [`*S-1-5-32-544`]), plus any explicitly reviewed `$extraApprovedSids`, while stopping immediately if unexpected `Deny` rules or unrecognized pre-existing principals exist (never blindly stripping legitimate principals).
3. Removes broad low-privilege principals (`Everyone` [`*S-1-1-0`], `Authenticated Users` [`*S-1-5-11`], `BUILTIN\Users` [`*S-1-5-32-545`], `ANONYMOUS LOGON` [`*S-1-5-7`], `BUILTIN\Guests` [`*S-1-5-32-546`]), applies `(OI)(CI)F` only to directories and `(F)` to existing files, and checks **every** `icacls` exit code explicitly.
4. Verifies `AreAccessRulesProtected`, zero `Deny` rules, and zero unapproved `Allow` principals across all items. **Note:** `Get-Acl` inspects NTFS ACL rules on disk only; it does not evaluate Windows group expansion, user privileges (`SeBackupPrivilege`), or share-level permissions (OS AuthZ/effective-access tooling is required for full effective-access proof).

```powershell
$ErrorActionPreference = "Stop"
$env:PATH = "C:\Program Files\PostgreSQL\17\bin;" + $env:PATH
New-Item -ItemType Directory -Force -Path "D:\backups\mika-ai" | Out-Null

function Invoke-NativeChecked {
  param(
    [Parameter(Mandatory = $true)][string]$FilePath,
    [Parameter(Mandatory = $true)][string[]]$ArgumentList,
    [string]$StdInText = $null,
    [switch]$CaptureOutput,
    [switch]$AllowNonZeroExit
  )
  $prevEap = $ErrorActionPreference
  $ErrorActionPreference = "Continue"
  try {
    $raw = if ($null -ne $StdInText) {
      $StdInText | & $FilePath @ArgumentList 2>&1
    } else {
      & $FilePath @ArgumentList 2>&1
    }
    $code = $LASTEXITCODE
  }
  finally {
    $ErrorActionPreference = $prevEap
  }
  $lines = @($raw | ForEach-Object { $_.ToString() })
  if (-not $AllowNonZeroExit -and $code -ne 0) {
    $tail = ($lines | Select-Object -Last 10) -join [Environment]::NewLine
    throw ("Native command '{0} {1}' failed (exit code {2}):`n{3}" -f $FilePath, ($ArgumentList -join " "), $code, $tail)
  }
  if ($CaptureOutput) {
    return [PSCustomObject]@{ ExitCode = $code; Lines = $lines }
  }
}

$whoRes = Invoke-NativeChecked -FilePath "whoami" -ArgumentList @() -CaptureOutput
$currentAccount = (($whoRes.Lines -join " ").Trim())
if ([string]::IsNullOrWhiteSpace($currentAccount)) {
  throw "Unable to determine current Windows account via whoami."
}

$currentSid = ([System.Security.Principal.NTAccount]$currentAccount).Translate([System.Security.Principal.SecurityIdentifier]).Value
$coreAllowedSids = @($currentSid, "S-1-5-18", "S-1-5-32-544")
# Add any explicitly reviewed legitimate service/backup SIDs here only after inspecting the audit output below:
$extraApprovedSids = @()
$approvedSids = @($coreAllowedSids + $extraApprovedSids)
$broadSidsToStrip = @("S-1-1-0", "S-1-5-11", "S-1-5-32-545", "S-1-5-7", "S-1-5-32-546")

function Resolve-AceSid {
  param([System.Security.AccessControl.FileSystemAccessRule]$Rule)
  try {
    return $Rule.IdentityReference.Translate([System.Security.Principal.SecurityIdentifier]).Value
  }
  catch {
    return $null
  }
}

$rootPath = "D:\backups\mika-ai"
$targetsBefore = @((Get-Item -LiteralPath $rootPath)) + @(Get-ChildItem -LiteralPath $rootPath -Recurse -Force)

Write-Output ("--- Pre-Hardening Recursive ACL Audit ({0} item(s)) ---" -f $targetsBefore.Count)
$unexpectedBefore = @()
$denyBefore = @()
foreach ($item in $targetsBefore) {
  $acl = Get-Acl -LiteralPath $item.FullName
  foreach ($rule in $acl.Access) {
    $sid = Resolve-AceSid -Rule $rule
    Write-Output ("[{0}] {1} ({2}) | {3} | {4} | Inherited={5}" -f $item.FullName, $rule.IdentityReference.Value, $(if ($sid) { $sid } else { "UNRESOLVED" }), $rule.AccessControlType, $rule.FileSystemRights, $rule.IsInherited)
    if ($rule.AccessControlType -eq [System.Security.AccessControl.AccessControlType]::Deny) {
      $denyBefore += ("{0} :: {1} ({2})" -f $item.FullName, $rule.IdentityReference.Value, $rule.FileSystemRights)
    }
    elseif ($null -eq $sid -or (($approvedSids -notcontains $sid) -and ($broadSidsToStrip -notcontains $sid) -and ($sid -ne "S-1-3-0"))) {
      $unexpectedBefore += ("{0} :: {1} ({2})" -f $item.FullName, $rule.IdentityReference.Value, $(if ($sid) { $sid } else { "UNRESOLVED" }))
    }
  }
}

if ($denyBefore.Count -gt 0) {
  throw ("Pre-existing DENY ACE(s) detected; review manually before changing ACLs:`n" + ($denyBefore -join "`n"))
}
if ($unexpectedBefore.Count -gt 0) {
  throw ("Unexpected non-broad principal(s) detected; add approved SIDs to `$extraApprovedSids or review manually before stripping:`n" + ($unexpectedBefore -join "`n"))
}

# Build /grant:r arguments using SID syntax (*SID:perm)
$dirGrantArgs = @()
$fileGrantArgs = @()
foreach ($sid in $approvedSids) {
  $dirGrantArgs += ("*{0}:(OI)(CI)F" -f $sid)
  $fileGrantArgs += ("*{0}:F" -f $sid)
}

# Harden root directory (OI)(CI) and every pre-existing child explicitly by object type, checking every icacls exit code
$rootArgs = @($rootPath, "/inheritance:r", "/grant:r") + $dirGrantArgs
Invoke-NativeChecked -FilePath "icacls" -ArgumentList $rootArgs

foreach ($item in $targetsBefore) {
  if ($item.FullName -ne $rootPath) {
    $itemArgs = @($item.FullName, "/inheritance:r", "/grant:r") + $(if ($item.PSIsContainer) { $dirGrantArgs } else { $fileGrantArgs })
    Invoke-NativeChecked -FilePath "icacls" -ArgumentList $itemArgs
  }
  $itemAclAfterGrant = Get-Acl -LiteralPath $item.FullName
  $presentBroadSids = @()
  foreach ($rule in $itemAclAfterGrant.Access) {
    $sid = Resolve-AceSid -Rule $rule
    if ($sid -and ($broadSidsToStrip -contains $sid) -and ($presentBroadSids -notcontains $sid)) {
      $presentBroadSids += $sid
    }
  }
  if ($presentBroadSids.Count -gt 0) {
    $removeArgs = @($item.FullName, "/remove:g") + @($presentBroadSids | ForEach-Object { "*" + $_ })
    Invoke-NativeChecked -FilePath "icacls" -ArgumentList $removeArgs
  }
}

$targetsAfter = @((Get-Item -LiteralPath $rootPath)) + @(Get-ChildItem -LiteralPath $rootPath -Recurse -Force)
Write-Output ("--- Post-Hardening Recursive ACL Inspection ({0} item(s)) ---" -f $targetsAfter.Count)
(Get-Acl -LiteralPath $rootPath).Access | Format-Table IdentityReference, FileSystemRights, AccessControlType, IsInherited -AutoSize

foreach ($item in $targetsAfter) {
  $acl = Get-Acl -LiteralPath $item.FullName
  if (-not $acl.AreAccessRulesProtected) {
    throw "Inheritance is still enabled on '$($item.FullName)'."
  }
  foreach ($rule in $acl.Access) {
    if ($rule.AccessControlType -ne [System.Security.AccessControl.AccessControlType]::Allow) {
      throw ("Unexpected non-Allow ({0}) ACE remains on '{1}' for '{2}'." -f $rule.AccessControlType, $item.FullName, $rule.IdentityReference.Value)
    }
    $sid = Resolve-AceSid -Rule $rule
    if ($null -eq $sid -or ($approvedSids -notcontains $sid)) {
      throw ("Unapproved ACL principal '{0}' remains on '{1}'." -f $rule.IdentityReference.Value, $item.FullName)
    }
  }
}

Write-Output ("PASS: Recursive NTFS ACL rules verified across {0} item(s) (approved SIDs only: {1}; zero Deny rules; inheritance disabled)." -f $targetsAfter.Count, ($approvedSids -join ", "))
Write-Output "NOTE: Get-Acl inspects NTFS ACL entries only; it does not evaluate Windows group expansion, SeBackupPrivilege, or share permissions."
Write-Output ("PowerShell Version: " + $PSVersionTable.PSVersion)
Invoke-NativeChecked -FilePath "pg_dump" -ArgumentList @("--version") -CaptureOutput | ForEach-Object { $_.Lines }
Invoke-NativeChecked -FilePath "pg_restore" -ArgumentList @("--version") -CaptureOutput | ForEach-Object { $_.Lines }
Invoke-NativeChecked -FilePath "psql" -ArgumentList @("--version") -CaptureOutput | ForEach-Object { $_.Lines }
Invoke-NativeChecked -FilePath "createdb" -ArgumentList @("--version") -CaptureOutput | ForEach-Object { $_.Lines }
```

---

## Step 2 — Obtain Supabase Session Pooler Details (Dashboard → Connect)

1. Open **Supabase Dashboard** → Project **`ppytyvmaswvvhsxtpwqd`** → click **Connect**.
2. Choose **Type: `URI`** and **Method: `Session pooler`** (`port 5432`, IPv4-compatible).
3. Copy **only** the exact **Host** displayed (`aws-X-ap-south-1.pooler.supabase.com`) and verify User is `postgres.ppytyvmaswvvhsxtpwqd`. Never write passwords or connection strings into scripts or logs.

---

## Step 3 — Run Non-Destructive `pg_dump` (`public` + `auth`) With Exact File-Creation Rollback

Safety guarantees:
- **Never overwrites prior backups:** Uses unique `yyyyMMdd_HHmmss` filenames and refuses to run if either target or `.tmp` path exists.
- **PowerShell 5.1 safe native calls:** Uses `Invoke-NativeChecked` to capture native stderr safely without premature termination while asserting `$LASTEXITCODE -eq 0` on every call.
- **Required TOC table verification before promotion:** Verifies `pg_restore --list` succeeds **and** asserts every required `public` and `auth` table (`TABLE DATA`) exists in its archive TOC before promoting `.tmp` files.
- **Exact tracking & PS 5.1 array rollback on ANY failure (before promotion, between moves, or after both moves):** Tracks files created by this run in standard `@()` arrays; if `-not $backupSucceeded`, `finally` removes only those files, reports `CRITICAL` explicitly if rollback fails, and leaves all older backups untouched.

```powershell
$ErrorActionPreference = "Stop"
$env:PATH = "C:\Program Files\PostgreSQL\17\bin;" + $env:PATH

function Invoke-NativeChecked {
  param(
    [Parameter(Mandatory = $true)][string]$FilePath,
    [Parameter(Mandatory = $true)][string[]]$ArgumentList,
    [string]$StdInText = $null,
    [switch]$CaptureOutput,
    [switch]$AllowNonZeroExit
  )
  $prevEap = $ErrorActionPreference
  $ErrorActionPreference = "Continue"
  try {
    $raw = if ($null -ne $StdInText) {
      $StdInText | & $FilePath @ArgumentList 2>&1
    } else {
      & $FilePath @ArgumentList 2>&1
    }
    $code = $LASTEXITCODE
  }
  finally {
    $ErrorActionPreference = $prevEap
  }
  $lines = @($raw | ForEach-Object { $_.ToString() })
  if (-not $AllowNonZeroExit -and $code -ne 0) {
    $tail = ($lines | Select-Object -Last 10) -join [Environment]::NewLine
    throw ("Native command '{0} {1}' failed (exit code {2}):`n{3}" -f $FilePath, ($ArgumentList -join " "), $code, $tail)
  }
  if ($CaptureOutput) {
    return [PSCustomObject]@{ ExitCode = $code; Lines = $lines }
  }
}

$backupDir = "D:\backups\mika-ai"
$runStamp = Get-Date -Format "yyyyMMdd_HHmmss"

$publicFinal = Join-Path $backupDir ("mika_public_pre_prod_{0}.dump" -f $runStamp)
$authFinal   = Join-Path $backupDir ("mika_auth_pre_prod_{0}.dump" -f $runStamp)
$publicTmp   = $publicFinal + ".tmp"
$authTmp     = $authFinal + ".tmp"

if ((Test-Path -LiteralPath $publicFinal) -or (Test-Path -LiteralPath $authFinal) -or (Test-Path -LiteralPath $publicTmp) -or (Test-Path -LiteralPath $authTmp)) {
  throw "Backup or temp file already exists for timestamp $runStamp. Re-run in 1 second; refusing overwrite."
}

$poolerHost = (Read-Host "Paste exact Session Pooler host from Supabase Connect").Trim()
if ([string]::IsNullOrWhiteSpace($poolerHost)) {
  throw "Session Pooler host is required."
}

$dbUser = "postgres.ppytyvmaswvvhsxtpwqd"
$securePw = Read-Host "Enter Supabase DB Password (masked)" -AsSecureString
$bstr = [System.IntPtr]::Zero

$createdTmpThisRun = @()
$createdFinalThisRun = @()
$backupSucceeded = $false

$requiredPublicTables = @(
  "boards", "classes", "subjects", "chapters", "topics", "lessons",
  "student_progress", "student_profiles",
  "_phase2_rls_backup", "_phase2_policy_backup", "_phase2_object_backup",
  "_phase2_acl_backup", "_phase2_lesson_compat_backup"
)
$requiredAuthTables = @("users", "identities")

try {
  $bstr = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePw)
  $env:PGPASSWORD = [System.Runtime.InteropServices.Marshal]::PtrToStringUni($bstr)
  $env:PGSSLMODE = "require"

  Write-Output "1/4 Backing up public schema to temporary archive..."
  $createdTmpThisRun += $publicTmp
  Invoke-NativeChecked -FilePath "pg_dump" -ArgumentList @(
    "-h", $poolerHost, "-p", "5432", "-U", $dbUser, "-d", "postgres",
    "--format=custom", "--no-owner", "--no-acl", "--schema=public",
    ("--file=" + $publicTmp)
  )

  Write-Output "2/4 Backing up auth schema to temporary archive..."
  $createdTmpThisRun += $authTmp
  Invoke-NativeChecked -FilePath "pg_dump" -ArgumentList @(
    "-h", $poolerHost, "-p", "5432", "-U", $dbUser, "-d", "postgres",
    "--format=custom", "--no-owner", "--no-acl", "--schema=auth",
    ("--file=" + $authTmp)
  )

  if ($bstr -ne [System.IntPtr]::Zero) {
    [System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
    $bstr = [System.IntPtr]::Zero
  }
  Remove-Item Env:PGPASSWORD, Env:PGSSLMODE -ErrorAction SilentlyContinue

  Write-Output "3/4 Verifying temporary archive existence and non-zero sizes..."
  foreach ($tmpFile in @($publicTmp, $authTmp)) {
    if (-not (Test-Path -LiteralPath $tmpFile)) {
      throw "Temporary archive missing: $tmpFile"
    }
    $len = (Get-Item -LiteralPath $tmpFile).Length
    if ($len -le 0) {
      throw "Temporary archive is empty (0 bytes): $tmpFile"
    }
    Write-Output ("TEMP ARCHIVE OK: {0} ({1} bytes)" -f $tmpFile, $len)
  }

  Write-Output "4/4 Verifying archive TOCs and required tables with pg_restore --list..."
  $publicToc = (Invoke-NativeChecked -FilePath "pg_restore" -ArgumentList @("--list", $publicTmp) -CaptureOutput).Lines
  $authToc   = (Invoke-NativeChecked -FilePath "pg_restore" -ArgumentList @("--list", $authTmp)   -CaptureOutput).Lines

  foreach ($tbl in $requiredPublicTables) {
    $pat = "\bTABLE DATA\s+public\s+" + [regex]::Escape($tbl) + "\b"
    if (-not ($publicToc | Select-String -Pattern $pat -Quiet)) {
      throw "Required table 'public.$tbl' missing from public archive TOC before promotion."
    }
  }
  foreach ($tbl in $requiredAuthTables) {
    $pat = "\bTABLE DATA\s+auth\s+" + [regex]::Escape($tbl) + "\b"
    if (-not ($authToc | Select-String -Pattern $pat -Quiet)) {
      throw "Required table 'auth.$tbl' missing from auth archive TOC before promotion."
    }
  }

  # Promote staged archives and record EVERY file created by this run in PS 5.1 arrays
  Move-Item -LiteralPath $publicTmp -Destination $publicFinal -ErrorAction Stop
  $createdFinalThisRun += $publicFinal

  Move-Item -LiteralPath $authTmp -Destination $authFinal -ErrorAction Stop
  $createdFinalThisRun += $authFinal

  # Post-move verification before committing success
  $pubSize = (Get-Item -LiteralPath $publicFinal -ErrorAction Stop).Length
  $authSize = (Get-Item -LiteralPath $authFinal -ErrorAction Stop).Length
  if ($pubSize -le 0 -or $authSize -le 0) {
    throw "Promoted archive size check failed."
  }

  Invoke-NativeChecked -FilePath "pg_restore" -ArgumentList @("--list", $publicFinal)
  Invoke-NativeChecked -FilePath "pg_restore" -ArgumentList @("--list", $authFinal)

  Write-Output ("PASS: Public backup verified -> {0} ({1} bytes)" -f $publicFinal, $pubSize)
  Write-Output ("PASS: Auth backup verified   -> {0} ({1} bytes)" -f $authFinal, $authSize)
  Write-Output ("PASS: Verified {0} required public table(s) and {1} required auth table(s) in archive TOCs." -f $requiredPublicTables.Count, $requiredAuthTables.Count)

  $backupSucceeded = $true
}
finally {
  if ($bstr -ne [System.IntPtr]::Zero) {
    [System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
  }
  Remove-Item Env:PGPASSWORD, Env:PGSSLMODE -ErrorAction SilentlyContinue
  if ($null -ne $securePw) { $securePw.Dispose() }
  Remove-Variable poolerHost, bstr, securePw -ErrorAction SilentlyContinue

  if (-not $backupSucceeded) {
    Write-Warning "Backup run did not complete successfully. Rolling back ONLY files created by this run..."
    $rollbackArtifacts = @($createdFinalThisRun) + @($createdTmpThisRun)
    $rollbackErrors = @()
    foreach ($fileToRemove in $rollbackArtifacts) {
      if (Test-Path -LiteralPath $fileToRemove) {
        try {
          Remove-Item -LiteralPath $fileToRemove -Force -ErrorAction Stop
          Write-Warning ("Rolled back run artifact: {0}" -f $fileToRemove)
        }
        catch {
          $critMsg = ("CRITICAL: Failed rolling back run artifact '{0}': {1}" -f $fileToRemove, $_.Exception.Message)
          $rollbackErrors += $critMsg
          Write-Error $critMsg
        }
      }
    }
    if ($rollbackErrors.Count -gt 0) {
      Write-Error ("CRITICAL: Backup rollback completed with {0} cleanup failure(s). Manual inspection of '{1}' required." -f $rollbackErrors.Count, $backupDir)
    }
  }
}
```

---

## Step 4 — Isolated Local Restore Test (Dependency Guard, Port & Identity Proof, Clean Shutdown, Trigger Check & Scorecard)

Safety guarantees:
- **Exact `.dump` matching, TOC dependency & empty-`student_profiles` guard:** Excludes `.dump.tmp` files, verifies required `public` + `auth` `TABLE DATA` entries, checks TOCs for unexpected extension dependencies (`gen_random_uuid()` uses core PostgreSQL 17, so neither `uuid-ossp` nor `pgcrypto` is blindly installed), and verifies `public.student_profiles` contains `0` rows before restoring onto the empty `auth.users` stub without fabricating identities or weakening `--exit-on-error`.
- **TCP Port `54329` pre-check + pre-start recheck + server identity proof:** Verifies port `54329` is free before disk writes **and** immediately before `pg_ctl start`, confirms `pg_isready`, and queries `SHOW data_directory;` from `127.0.0.1:54329`, aborting unless the responding server matches this run's unique `$pgData` path.
- **Zero Supabase contact:** Clears all `PG*` env variables, passes `-X` (`--no-psqlrc`) to `psql`, and connects exclusively to `127.0.0.1:54329`.
- **Pre-`initdb` run ownership & handle all failure paths:** Establishes `$runOwnerMarker` inside a unique `$runRoot` directory and header-marked `$pgLog` **before** running `initdb`, tracks `$pgStartAttempted` **before** `pg_ctl start` (catching partial/timed-out startups), attempts `-m fast` then `-m immediate`, verifies `pg_ctl status` + absent `postmaster.pid`, deletes `$pgLog` / `$pgData` / `$runRoot` only after confirming ownership and zero active Postgres process, and emits `MANUAL CLEANUP REQUIRED` / `CRITICAL` otherwise.
- **Trigger property + transactional rollback isolation:** Verifies `handle_new_student_user()` has `SECURITY DEFINER` (`prosecdef = true`) and `search_path=public` (`proconfig`), tests the trigger inside `BEGIN; ... ROLLBACK;`, and verifies zero synthetic test rows remain afterwards.

```powershell
$ErrorActionPreference = "Stop"
$env:PATH = "C:\Program Files\PostgreSQL\17\bin;" + $env:PATH

Remove-Item Env:PGHOST, Env:PGPORT, Env:PGUSER, Env:PGDATABASE, Env:PGPASSWORD, Env:PGSSLMODE -ErrorAction SilentlyContinue

function Invoke-NativeChecked {
  param(
    [Parameter(Mandatory = $true)][string]$FilePath,
    [Parameter(Mandatory = $true)][string[]]$ArgumentList,
    [string]$StdInText = $null,
    [switch]$CaptureOutput,
    [switch]$AllowNonZeroExit
  )
  $prevEap = $ErrorActionPreference
  $ErrorActionPreference = "Continue"
  try {
    $raw = if ($null -ne $StdInText) {
      $StdInText | & $FilePath @ArgumentList 2>&1
    } else {
      & $FilePath @ArgumentList 2>&1
    }
    $code = $LASTEXITCODE
  }
  finally {
    $ErrorActionPreference = $prevEap
  }
  $lines = @($raw | ForEach-Object { $_.ToString() })
  if (-not $AllowNonZeroExit -and $code -ne 0) {
    $tail = ($lines | Select-Object -Last 10) -join [Environment]::NewLine
    throw ("Native command '{0} {1}' failed (exit code {2}):`n{3}" -f $FilePath, ($ArgumentList -join " "), $code, $tail)
  }
  if ($CaptureOutput) {
    return [PSCustomObject]@{ ExitCode = $code; Lines = $lines }
  }
}

function Assert-TcpPortFree {
  param([Parameter(Mandatory = $true)][int]$Port)
  $listeners = [System.Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners()
  if ($listeners | Where-Object { $_.Port -eq $Port }) {
    throw "TCP port $Port is already occupied (active listener). Stopping without creating directories or starting PostgreSQL."
  }
  $probe = $null
  try {
    $probe = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, $Port)
    $probe.Start()
  }
  catch {
    throw ("TCP port 127.0.0.1:{0} bind check failed ({1}). Stopping safely." -f $Port, $_.Exception.Message)
  }
  finally {
    if ($null -ne $probe) { $probe.Stop() }
  }
}

# Criterion 1 & 2 pre-check on latest finalized .dump files only (exclude .tmp)
$latestPublic = Get-ChildItem -LiteralPath "D:\backups\mika-ai" -Filter "mika_public_pre_prod_*.dump" |
  Where-Object { $_.Extension -eq ".dump" } |
  Sort-Object LastWriteTime -Descending | Select-Object -First 1
$latestAuth = Get-ChildItem -LiteralPath "D:\backups\mika-ai" -Filter "mika_auth_pre_prod_*.dump" |
  Where-Object { $_.Extension -eq ".dump" } |
  Sort-Object LastWriteTime -Descending | Select-Object -First 1

$c1DumpsExistNonZero = ($null -ne $latestPublic -and $null -ne $latestAuth -and $latestPublic.Length -gt 0 -and $latestAuth.Length -gt 0)
if (-not $c1DumpsExistNonZero) {
  throw "FAIL [Criteria 1]: Valid finalized public and auth .dump files not found or empty under D:\backups\mika-ai."
}

$pubTocRes  = Invoke-NativeChecked -FilePath "pg_restore" -ArgumentList @("--list", $latestPublic.FullName) -CaptureOutput -AllowNonZeroExit
$authTocRes = Invoke-NativeChecked -FilePath "pg_restore" -ArgumentList @("--list", $latestAuth.FullName)   -CaptureOutput -AllowNonZeroExit
$requiredPublicTables = @(
  "boards", "classes", "subjects", "chapters", "topics", "lessons",
  "student_progress", "student_profiles",
  "_phase2_rls_backup", "_phase2_policy_backup", "_phase2_object_backup",
  "_phase2_acl_backup", "_phase2_lesson_compat_backup"
)
$requiredAuthTables = @("users", "identities")

$pubHasTables = ($pubTocRes.ExitCode -eq 0)
if ($pubHasTables) {
  foreach ($tbl in $requiredPublicTables) {
    if (-not ($pubTocRes.Lines | Select-String -Pattern ("\bTABLE DATA\s+public\s+" + [regex]::Escape($tbl) + "\b") -Quiet)) {
      $pubHasTables = $false; break
    }
  }
}
$authHasTables = ($authTocRes.ExitCode -eq 0)
if ($authHasTables) {
  foreach ($tbl in $requiredAuthTables) {
    if (-not ($authTocRes.Lines | Select-String -Pattern ("\bTABLE DATA\s+auth\s+" + [regex]::Escape($tbl) + "\b") -Quiet)) {
      $authHasTables = $false; break
    }
  }
}
$c2ListVerified = ($pubHasTables -and $authHasTables)
if (-not $c2ListVerified) {
  throw "FAIL [Criteria 2]: pg_restore --list or required table TOC check failed on public or auth archive."
}

# Dependency pre-check: ensure no unexpected extensions or non-empty student_profiles rows referencing auth.users(id)
$unexpectedExtLines = @($pubTocRes.Lines | Where-Object { $_ -notmatch '^\s*;' -and $_ -match '\bEXTENSION\b' })
if ($unexpectedExtLines.Count -gt 0) {
  throw ("Unexpected EXTENSION entry detected in public archive TOC (schema evidence uses core gen_random_uuid() only); review required before local restore:`n" + ($unexpectedExtLines -join "`n"))
}

$profileCopyLines = (Invoke-NativeChecked -FilePath "pg_restore" -ArgumentList @("--schema=public", "--table=student_profiles", "--data-only", "-f", "-", $latestPublic.FullName) -CaptureOutput).Lines
$inProfileCopy = $false
$profileRowCount = 0
foreach ($ln in $profileCopyLines) {
  if ($ln -match '^COPY public\.student_profiles\b.*FROM stdin;$') {
    $inProfileCopy = $true
    continue
  }
  if ($inProfileCopy) {
    if ($ln -eq '\.') {
      $inProfileCopy = $false
      continue
    }
    if (-not [string]::IsNullOrWhiteSpace($ln)) {
      $profileRowCount++
    }
  }
}
if ($profileRowCount -gt 0) {
  throw ("LIMITATION: Public archive contains {0} public.student_profiles row(s) with FK to auth.users(id). Never fabricating auth.users identities or weakening constraints; restore auth types and matching real auth.users rows from '{1}' before restoring non-empty profiles." -f $profileRowCount, $latestAuth.FullName)
}

# Port 54329 availability pre-check BEFORE touching disk
$restorePort = 54329
Assert-TcpPortFree -Port $restorePort

$runId          = "{0}_{1}" -f (Get-Date -Format "yyyyMMdd_HHmmss"), $PID
$runRoot        = Join-Path "D:\backups\mika-ai" ("_local_restore_run_{0}" -f $runId)
$pgData         = Join-Path $runRoot "pgdata"
$pgLog          = Join-Path $runRoot "restore.log"
$runOwnerName   = ".mika_restore_run_owner.marker"
$runOwnerPath   = Join-Path $runRoot $runOwnerName
$markerName     = ".mika_restore_test_cluster.marker"
$markerText     = "MIKA_RESTORE_TEST_CLUSTER_" + $runId
$logHeader      = "# " + $markerText + " LOG"
$markerPath     = Join-Path $pgData $markerName
$pgVerPath      = Join-Path $pgData "PG_VERSION"

if (Test-Path -LiteralPath $runRoot) {
  throw "Unique restore run directory '$runRoot' already exists. Stopping without modifying or deleting anything."
}

$runRootCreatedByRun   = $false
$pgClusterInitialized  = $false
$pgStartAttempted      = $false
$pgStartSucceeded      = $false
$logCreatedByRun       = $false

$c3RestoreComplete   = $false
$c4BaselineMatch     = $false
$c5TriggerVerified   = $false
$c6ClusterStopped    = $false
$c6ClusterCleaned    = $false

try {
  # Establish strict directory & log ownership BEFORE initdb runs
  New-Item -ItemType Directory -Force -Path $runRoot -ErrorAction Stop | Out-Null
  Set-Content -LiteralPath $runOwnerPath -Value $markerText -NoNewline -Encoding ASCII -ErrorAction Stop
  $runRootCreatedByRun = $true

  Set-Content -LiteralPath $pgLog -Value $logHeader -Encoding ASCII -ErrorAction Stop
  $logCreatedByRun = $true

  Invoke-NativeChecked -FilePath "initdb" -ArgumentList @("-D", $pgData, "-U", "postgres", "--auth=trust", "--encoding=UTF8", "--locale=C")
  Set-Content -LiteralPath $markerPath -Value $markerText -NoNewline -Encoding ASCII -ErrorAction Stop
  $pgClusterInitialized = $true

  # Recheck port availability immediately before startup
  Assert-TcpPortFree -Port $restorePort

  $pgStartAttempted = $true
  Invoke-NativeChecked -FilePath "pg_ctl" -ArgumentList @("-D", $pgData, "-l", $pgLog, "-o", ("-p " + $restorePort), "start")
  $pgStartSucceeded = $true

  # Verify pg_isready succeeds and confirm responding server owns this exact $pgData directory
  $readyOk = $false
  for ($i = 0; $i -lt 10; $i++) {
    $readyRes = Invoke-NativeChecked -FilePath "pg_isready" -ArgumentList @("-h", "127.0.0.1", "-p", "$restorePort", "-U", "postgres") -CaptureOutput -AllowNonZeroExit
    if ($readyRes.ExitCode -eq 0) { $readyOk = $true; break }
    Start-Sleep -Milliseconds 200
  }
  if (-not $readyOk) {
    throw "pg_isready failed for 127.0.0.1:$restorePort after pg_ctl start."
  }

  $dirRes = Invoke-NativeChecked -FilePath "psql" -ArgumentList @("-X", "-h", "127.0.0.1", "-p", "$restorePort", "-U", "postgres", "-d", "postgres", "-t", "-A", "-v", "ON_ERROR_STOP=1") -StdInText "SHOW data_directory;" -CaptureOutput
  $actualDataDir   = (($dirRes.Lines -join "`n").Trim())
  $expectedNorm    = [System.IO.Path]::GetFullPath($pgData).TrimEnd('\', '/').ToLowerInvariant()
  $actualNorm      = [System.IO.Path]::GetFullPath($actualDataDir).TrimEnd('\', '/').ToLowerInvariant()
  if ($actualNorm -ne $expectedNorm) {
    throw ("ABORT: Server responding on 127.0.0.1:{0} reports data_directory='{1}', expected '{2}'. Refusing to touch another PostgreSQL instance." -f $restorePort, $actualDataDir, $pgData)
  }
  Write-Output ("Verified local PostgreSQL instance identity: data_directory='{0}'" -f $actualDataDir)

  Invoke-NativeChecked -FilePath "createdb" -ArgumentList @("-h", "127.0.0.1", "-p", "$restorePort", "-U", "postgres", "mika_restore_test")

  # Schema-evidenced minimal dependencies only:
  # - No extensions added: curriculum PKs use core PostgreSQL 17 gen_random_uuid() (zero uuid-ossp/pgcrypto usage).
  # - RLS policies reference anon, authenticated, service_role, and auth.uid().
  # - student_progress.student_id is text ('demo-student', no auth.users FK); student_profiles.id references auth.users(id) with 0 rows verified above.
  # - public.rls_auto_enable() is PL/pgSQL RETURNS event_trigger in schema public (database event trigger ensure_rls is outside schema public).
  $stubSql = @"
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN BYPASSRLS;
CREATE SCHEMA IF NOT EXISTS auth;
CREATE TABLE IF NOT EXISTS auth.users (
  id uuid PRIMARY KEY,
  raw_user_meta_data jsonb
);
CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS 'SELECT NULL::uuid';
"@
  Invoke-NativeChecked -FilePath "psql" -ArgumentList @("-X", "-h", "127.0.0.1", "-p", "$restorePort", "-U", "postgres", "-d", "mika_restore_test", "-v", "ON_ERROR_STOP=1") -StdInText $stubSql

  Write-Output ("Restoring verified archive: {0}" -f $latestPublic.FullName)
  Invoke-NativeChecked -FilePath "pg_restore" -ArgumentList @("-h", "127.0.0.1", "-p", "$restorePort", "-U", "postgres", "-d", "mika_restore_test", "--no-owner", "--no-acl", "--exit-on-error", $latestPublic.FullName)
  $c3RestoreComplete = $true

  # Machine-readable exact baseline count assertion
  $countSql = @'
SELECT concat_ws('|',
  (SELECT COUNT(*)::int FROM public.boards),
  (SELECT COUNT(*)::int FROM public.classes),
  (SELECT COUNT(*)::int FROM public.subjects),
  (SELECT COUNT(*)::int FROM public.chapters),
  (SELECT COUNT(*)::int FROM public.topics),
  (SELECT COUNT(*)::int FROM public.lessons),
  (SELECT COUNT(*)::int FROM public.lessons WHERE is_active),
  (SELECT COUNT(*)::int FROM public.student_progress),
  (SELECT COUNT(*)::int FROM public.student_profiles)
);
'@
  $countRes = Invoke-NativeChecked -FilePath "psql" -ArgumentList @("-X", "-h", "127.0.0.1", "-p", "$restorePort", "-U", "postgres", "-d", "mika_restore_test", "-t", "-A", "-v", "ON_ERROR_STOP=1") -StdInText $countSql -CaptureOutput
  $countOut = (($countRes.Lines -join "`n").Trim())
  Write-Output ("Restored counts (boards|classes|subjects|chapters|topics|lessons_total|lessons_active|progress|profiles): " + $countOut)
  if ($countOut -ne "1|12|15|12|74|42|14|1|0") {
    throw "Baseline count mismatch! Expected '1|12|15|12|74|42|14|1|0', got '$countOut'."
  }
  $c4BaselineMatch = $true

  # Print constraints, indexes, and RLS verification
  $metaSql = @'
SELECT conrelid::regclass AS table_name, contype, conname
FROM pg_constraint WHERE connamespace = 'public'::regnamespace ORDER BY 1, 2, 3;
SELECT tablename, indexname FROM pg_indexes WHERE schemaname = 'public' ORDER BY 1, 2;
SELECT c.relname, c.relrowsecurity FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind = 'r' ORDER BY 1;
'@
  $metaRes = Invoke-NativeChecked -FilePath "psql" -ArgumentList @("-X", "-h", "127.0.0.1", "-p", "$restorePort", "-U", "postgres", "-d", "mika_restore_test", "-v", "ON_ERROR_STOP=1") -StdInText $metaSql -CaptureOutput
  $metaRes.Lines | ForEach-Object { Write-Output $_ }

  # Verify SECURITY DEFINER + search_path=public AND test synthetic user trigger inside BEGIN..ROLLBACK
  $trigPropSql = @'
SELECT concat_ws('|', p.prosecdef::text, ('search_path=public' = ANY(p.proconfig))::text)
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname = 'handle_new_student_user';
'@
  $propRes = Invoke-NativeChecked -FilePath "psql" -ArgumentList @("-X", "-h", "127.0.0.1", "-p", "$restorePort", "-U", "postgres", "-d", "mika_restore_test", "-t", "-A", "-v", "ON_ERROR_STOP=1") -StdInText $trigPropSql -CaptureOutput
  $propOut = (($propRes.Lines -join "`n").Trim())
  if ($propOut -ne "true|true") {
    throw "Function property check failed for public.handle_new_student_user(): expected 'true|true' (SECURITY DEFINER + search_path=public), got '$propOut'."
  }

  $trigSql = @'
BEGIN;
CREATE TRIGGER on_auth_user_created_student_profile
  AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_student_user();
INSERT INTO auth.users (id, raw_user_meta_data)
VALUES ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '{"first_name":"Test","last_name":"Student","phone":"9999999999"}'::jsonb);
SELECT concat_ws('|', id::text, first_name, last_name, phone)
FROM public.student_profiles WHERE id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
ROLLBACK;
'@
  $trigRes = Invoke-NativeChecked -FilePath "psql" -ArgumentList @("-X", "-h", "127.0.0.1", "-p", "$restorePort", "-U", "postgres", "-d", "mika_restore_test", "-q", "-t", "-A", "-v", "ON_ERROR_STOP=1") -StdInText $trigSql -CaptureOutput
  $trigOut = ([string]($trigRes.Lines | Where-Object { $_ -match '\|' } | Select-Object -Last 1)).Trim()
  if ($trigOut -ne "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa|Test|Student|9999999999") {
    throw "Trigger row mismatch inside transaction! Got '$trigOut'."
  }

  $postRollbackSql = @'
SELECT concat_ws('|',
  (SELECT COUNT(*)::int FROM public.student_profiles WHERE id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'),
  (SELECT COUNT(*)::int FROM auth.users WHERE id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa')
);
'@
  $postRollbackRes = Invoke-NativeChecked -FilePath "psql" -ArgumentList @("-X", "-h", "127.0.0.1", "-p", "$restorePort", "-U", "postgres", "-d", "mika_restore_test", "-t", "-A", "-v", "ON_ERROR_STOP=1") -StdInText $postRollbackSql -CaptureOutput
  $postRollbackOut = (($postRollbackRes.Lines -join "`n").Trim())
  if ($postRollbackOut -ne "0|0") {
    throw "Synthetic trigger test data leaked after ROLLBACK! Remaining counts: '$postRollbackOut'."
  }
  $c5TriggerVerified = $true

  Invoke-NativeChecked -FilePath "dropdb" -ArgumentList @("-h", "127.0.0.1", "-p", "$restorePort", "-U", "postgres", "mika_restore_test")
}
finally {
  # 1. Inspect and stop ONLY this run's exact PostgreSQL cluster (even if pg_ctl start timed out or failed)
  $pgDataExists = Test-Path -LiteralPath $pgData
  $pidFilePath  = Join-Path $pgData "postmaster.pid"
  $pidExists    = $pgDataExists -and (Test-Path -LiteralPath $pidFilePath)
  $noActivePg   = $false

  if ($pgStartAttempted -and $pgDataExists) {
    $preStatus = Invoke-NativeChecked -FilePath "pg_ctl" -ArgumentList @("-D", $pgData, "status") -CaptureOutput -AllowNonZeroExit
    if ($preStatus.ExitCode -eq 0 -or $pidExists) {
      $fastRes = Invoke-NativeChecked -FilePath "pg_ctl" -ArgumentList @("-D", $pgData, "stop", "-m", "fast") -CaptureOutput -AllowNonZeroExit
      if ($fastRes.ExitCode -ne 0) {
        Write-Warning ("Fast shutdown returned exit code {0} ({1}); attempting reported fallback: -m immediate..." -f $fastRes.ExitCode, (($fastRes.Lines -join " ").Trim()))
        $immRes = Invoke-NativeChecked -FilePath "pg_ctl" -ArgumentList @("-D", $pgData, "stop", "-m", "immediate") -CaptureOutput -AllowNonZeroExit
        if ($immRes.ExitCode -ne 0) {
          Write-Warning ("Immediate shutdown returned exit code {0} ({1})." -f $immRes.ExitCode, (($immRes.Lines -join " ").Trim()))
        }
      }
      Start-Sleep -Milliseconds 300
    }

    $postStatus = Invoke-NativeChecked -FilePath "pg_ctl" -ArgumentList @("-D", $pgData, "status") -CaptureOutput -AllowNonZeroExit
    $pidExists  = Test-Path -LiteralPath $pidFilePath
    if (-not $pidExists -and ($postStatus.ExitCode -eq 3 -or ($postStatus.ExitCode -eq 4 -and -not $pgStartSucceeded -and -not (Test-Path -LiteralPath $pgVerPath)))) {
      $c6ClusterStopped = $true
      $noActivePg       = $true
    }
    else {
      Write-Error ("CRITICAL: Failed verifying stop of local PostgreSQL cluster in '{0}' (pg_ctl status={1}, postmaster.pid={2}). Manual stop required." -f $pgData, $postStatus.ExitCode, $pidExists)
    }
  }
  elseif ($pgDataExists) {
    if ($pidExists) {
      Write-Error ("CRITICAL: Unexpected postmaster.pid found inside unstarted '{0}'. Preserving directory for manual inspection." -f $pgData)
    }
    else {
      $c6ClusterStopped = $true
      $noActivePg       = $true
    }
  }
  else {
    $c6ClusterStopped = $true
    $noActivePg       = $true
  }

  # 2. Verify run ownership + log ownership + zero active Postgres process BEFORE deleting anything
  $runOwned = $false
  if ($runRootCreatedByRun -and (Test-Path -LiteralPath $runOwnerPath)) {
    $ownerText = ([string](Get-Content -LiteralPath $runOwnerPath -Raw -ErrorAction SilentlyContinue)).Trim()
    $runOwned  = ($ownerText -eq $markerText)
  }

  $clusterOwned = $true
  if ($pgDataExists) {
    if ($pgClusterInitialized) {
      $verOk = (Test-Path -LiteralPath $pgVerPath) -and (([string](Get-Content -LiteralPath $pgVerPath -Raw -ErrorAction SilentlyContinue)).Trim() -eq "17")
      $mrkOk = (Test-Path -LiteralPath $markerPath) -and (([string](Get-Content -LiteralPath $markerPath -Raw -ErrorAction SilentlyContinue)).Trim() -eq $markerText)
      $clusterOwned = ($verOk -and $mrkOk)
    }
    else {
      # Partial initdb failure prior to marker creation: ownership rests strictly on verified $runOwnerPath
      $clusterOwned = $runOwned
    }
  }

  $logOwned = $true
  if (Test-Path -LiteralPath $pgLog) {
    $firstLogLine = ([string](Get-Content -LiteralPath $pgLog -TotalCount 1 -ErrorAction SilentlyContinue)).Trim()
    $logOwned = ($logCreatedByRun -and $runOwned -and ($firstLogLine -eq $logHeader))
  }

  if ($runRootCreatedByRun) {
    if ($runOwned -and $clusterOwned -and $logOwned -and $noActivePg) {
      try {
        Remove-Item -LiteralPath $runRoot -Recurse -Force -ErrorAction Stop
        $c6ClusterCleaned = $true
      }
      catch {
        Write-Warning ("MANUAL CLEANUP REQUIRED: Failed deleting verified restore run directory '{0}': {1}" -f $runRoot, $_.Exception.Message)
      }
    }
    else {
      Write-Warning ("MANUAL CLEANUP REQUIRED: Preserving '{0}' (runOwned={1}, clusterOwned={2}, logOwned={3}, noActivePg={4})." -f $runRoot, $runOwned, $clusterOwned, $logOwned, $noActivePg)
    }
  }

  Write-Output "=== FINAL BACKUP & RESTORE ACCEPTANCE CRITERIA ==="
  Write-Output ("1. Both dumps exist & nonzero    : " + $(if ($c1DumpsExistNonZero) { "PASS" } else { "FAIL" }))
  Write-Output ("2. Both dumps pass pg_restore -l : " + $(if ($c2ListVerified) { "PASS" } else { "FAIL" }))
  Write-Output ("3. Public restore complete       : " + $(if ($c3RestoreComplete) { "PASS" } else { "FAIL" }))
  Write-Output ("4. Baseline counts match exactly : " + $(if ($c4BaselineMatch) { "PASS" } else { "FAIL" }))
  Write-Output ("5. Auth trigger test succeeds    : " + $(if ($c5TriggerVerified) { "PASS" } else { "FAIL" }))
  Write-Output ("6. Test cluster stopped & cleaned: " + $(if ($c6ClusterStopped -and $c6ClusterCleaned) { "PASS" } else { "FAIL" }))

  $overall = $c1DumpsExistNonZero -and $c2ListVerified -and $c3RestoreComplete -and $c4BaselineMatch -and $c5TriggerVerified -and $c6ClusterStopped -and $c6ClusterCleaned
  Write-Output ("BACKUP READINESS OVERALL         : " + $(if ($overall) { "PASS" } else { "FAIL" }))
}
```
