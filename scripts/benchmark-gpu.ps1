param(
  [ValidateSet('tiny', 'base', 'small', 'large-v3-turbo-q5_0', 'large-v3-q5_0')][string] $Model = 'base',
  [ValidateRange(1, 9)][int] $Runs = 3
)

# Use only synthesized speech. Each pair receives the same WAV bytes over stdin.
$ErrorActionPreference = 'Stop'
$Model = $Model.ToLowerInvariant()
$runtime = Join-Path $PSScriptRoot '..\.local'
$engine = Join-Path $runtime 'whisper-cli.exe'
$plugin = Join-Path $runtime 'gpu\ggml-vulkan.dll'
if (!(Test-Path -LiteralPath $engine) -or !(Test-Path -LiteralPath $plugin)) {
  throw 'Run npm run setup first.'
}
node -e "require('./src/models').library.installed('$Model').then(ok => process.exitCode = ok ? 0 : 1)"
if ($LASTEXITCODE) { throw "Install or repair the $Model model before measuring." }

Add-Type -AssemblyName System.Speech
$speaker = New-Object System.Speech.Synthesis.SpeechSynthesizer
$voice = $speaker.GetInstalledVoices() | Where-Object {
  $_.Enabled -and $_.VoiceInfo.Culture.TwoLetterISOLanguageName -in 'es','en'
} | Sort-Object { $_.VoiceInfo.Culture.TwoLetterISOLanguageName } -Descending | Select-Object -First 1
if (!$voice) { throw 'Install a Spanish or English Windows speech voice.' }
$language = $voice.VoiceInfo.Culture.TwoLetterISOLanguageName
$speaker.SelectVoice($voice.VoiceInfo.Name)

function New-SpeechSample([string] $text) {
  $stream = [IO.MemoryStream]::new()
  try {
    $speaker.SetOutputToWaveStream($stream)
    $speaker.Speak($text)
    $speaker.SetOutputToNull()
    return ,$stream.ToArray()
  } finally { $stream.Dispose() }
}

if ($language -eq 'es') {
  $short = 'Buenos d' + [char]237 + 'as. Hoy vamos a preparar una taza de caf' + [char]233 + ' en la cocina.'
  $long = @'
Al amanecer nos encontramos en la plaza del pueblo para organizar una salida al campo.
Antes de partir pasamos por el mercado y compramos pan, fruta y dos botellas de agua.
El camino al lago empieza junto a la biblioteca y sube por una ladera cubierta de flores.
El primer tramo es bastante estrecho y hay que caminar despacio entre los pinos.
Cuando llegamos al puente de madera, nos detuvimos a escuchar el sonido del agua.
Una familia de patos cruzaba el lago mientras varias aves volaban sobre la orilla.
Laura preparaba la comida y Pedro buscaba un lugar a la sombra para descansar.
Por la tarde guardamos las mochilas y volvimos por un sendero diferente.
Antes de regresar a casa nos despedimos en la puerta de la biblioteca.
'@
} else {
  $short = 'Good morning. Today we are going to make a cup of coffee in the kitchen.'
  $long = @'
At sunrise we met in the village square to plan a walk in the countryside.
Before leaving we bought bread, fruit and two bottles of water at the market.
The trail to the lake starts next to the library and climbs a hill covered in flowers.
The first section is quite narrow and we had to walk slowly between the pine trees.
When we reached the wooden bridge, we stopped to listen to the sound of the water.
A family of ducks was crossing the lake as several birds flew over the shore.
Laura prepared lunch while Peter found a place to rest in the shade near the river.
In the afternoon we packed our bags and followed a different path back to town.
Before going home we said goodbye at the entrance to the library.
'@
}
try {
  $samples = [ordered]@{ Short = New-SpeechSample $short; Long = New-SpeechSample $long }
} finally { $speaker.Dispose() }

function Measure-Whisper([byte[]] $wav, [string] $backend) {
  $process = [Diagnostics.Process]::new()
  $info = $process.StartInfo
  $info.FileName = $engine
  $info.WorkingDirectory = $runtime
  $info.UseShellExecute = $false
  $info.CreateNoWindow = $true
  $info.RedirectStandardInput = $info.RedirectStandardOutput = $info.RedirectStandardError = $true
  $info.StandardOutputEncoding = $info.StandardErrorEncoding = [Text.Encoding]::UTF8
  $info.Arguments = "-m ggml-$Model.bin -l $language -otxt -of - -f -"
  $info.EnvironmentVariables.Remove('GGML_BACKEND_PATH')
  if ($backend -eq 'GPU') { $info.EnvironmentVariables['GGML_BACKEND_PATH'] = 'gpu/ggml-vulkan.dll' }
  else { $info.Arguments += ' -ng' }
  $peak = 0
  $started = $false
  $watch = [Diagnostics.Stopwatch]::StartNew()
  try {
    $started = $process.Start()
    $output = $process.StandardOutput.ReadToEndAsync()
    $log = $process.StandardError.ReadToEndAsync()
    $write = $process.StandardInput.BaseStream.WriteAsync($wav, 0, $wav.Length)
    $closed = $false
    while (!$process.WaitForExit(25)) {
      if ($watch.Elapsed.TotalSeconds -gt 240) { throw "$backend timed out" }
      if (!$closed -and $write.IsCompleted) {
        $write.Wait()
        $process.StandardInput.Close()
        $closed = $true
      }
      $process.Refresh()
      try { $peak = [Math]::Max([long]$peak, $process.PeakWorkingSet64) }
      catch [InvalidOperationException] { if (!$process.HasExited) { throw } }
    }
    $watch.Stop()
    $diagnostics = $log.Result
    $text = $output.Result.Trim() -replace '\s+', ' '
    if ($process.ExitCode -ne 0 -or !$text -or !$peak) { throw "$backend failed to process the sample" }
    if ($backend -eq 'GPU' -and ($diagnostics -notmatch 'whisper_backend_init_gpu: using Vulkan\d+ backend' -or
        $diagnostics -match 'failed to initialize Vulkan')) {
      throw 'Whisper did not use Vulkan. CPU fallback cannot count as a GPU measurement.'
    }
    if ($diagnostics -notmatch 'processing .+?\(\d+ samples,\s*([\d.]+) sec') { throw 'Unknown audio duration' }
    [pscustomobject]@{ AudioSeconds = $Matches[1]; Backend = $backend; TimeMs = $watch.ElapsedMilliseconds
      PeakWorkingSetMiB = [Math]::Round($peak / 1MB, 1); Text = $text }
  } finally {
    if ($started -and !$process.HasExited) { $process.Kill() }
    $process.Dispose()
  }
}

function Get-MedianValue([double[]] $values) {
  $sorted = @($values | Sort-Object)
  $middle = ($values.Length - 1) / 2
  return ($sorted[[Math]::Floor($middle)] + $sorted[[Math]::Ceiling($middle)]) / 2
}

Write-Host "Whisper $Model | $($voice.VoiceInfo.Name) | process peak working set in MiB (excludes separate VRAM)"
foreach ($backend in 'CPU','GPU') {
  $result = Measure-Whisper $samples.Short $backend
  Write-Host "Warm-up $backend $($result.TimeMs) ms | $($result.Text)"
}
foreach ($sample in $samples.Keys) {
  $measurements = @()
  for ($i = 1; $i -le $Runs; $i++) {
    $order = if ($i % 2) { 'CPU','GPU' } else { 'GPU','CPU' }
    foreach ($backend in $order) {
      $result = Measure-Whisper $samples[$sample] $backend
      $measurements += $result
      Write-Host "$sample $($result.AudioSeconds) s | $i $backend | $($result.TimeMs) ms | $($result.PeakWorkingSetMiB) MiB | $($result.Text.Length) chars"
      if ($i -eq 1) { Write-Host $result.Text }
    }
    if ($measurements[-2].Text -cne $measurements[-1].Text) {
      Write-Warning "$sample round $i produced different CPU and GPU transcripts."
    }
  }
  foreach ($backend in 'CPU','GPU') {
    $group = $measurements | Where-Object Backend -EQ $backend
    $ms = Get-MedianValue $group.TimeMs
    $ram = Get-MedianValue $group.PeakWorkingSetMiB
    Write-Host "Median $sample $backend | $ms ms | $ram MiB"
  }
}
