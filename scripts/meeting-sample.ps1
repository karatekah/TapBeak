param([Parameter(Mandatory=$true)][string] $OutputPath)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech

# Each utterance has a unique keyword. Consecutive turns by one speaker
# prevent a simple alternation from passing the speaker assignment test.
$turns = @(
    @(1, 'library', 'Good morning everyone. Our meeting today is about the new library.'),
    @(2, 'garden', 'The building has a quiet garden behind the main entrance.'),
    @(1, 'chairs', 'We need more tables and chairs in the reading room.'),
    @(1, 'windows', 'Please remember to open the windows before the students arrive.'),
    @(2, 'books', 'The teachers will bring the books on Monday morning.'),
    @(1, 'coffee', 'I can also bring some coffee for the volunteers.'),
    @(2, 'parking', 'Can you check the parking area across the street?'),
    @(1, 'buses', 'Yes, there is enough space for two buses and several cars.'),
    @(1, 'tickets', 'Excellent. We should send the tickets to the families tomorrow.'),
    @(2, 'photos', 'Thank you. I will share the photos after the event.')
)

$voices = @('Microsoft David Desktop', 'Microsoft Zira Desktop')
$voice = New-Object System.Speech.Synthesis.SpeechSynthesizer
$voice.Rate = -2
$format = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(16000, 16, 1)
$audio = New-Object System.IO.MemoryStream
$silence = New-Object byte[] (32 * 700)
try {
    $available = $voice.GetInstalledVoices() | Where-Object Enabled | ForEach-Object { $_.VoiceInfo.Name }
    foreach ($name in $voices) {
        if ($name -notin $available) { exit 2 }
    }
    $reference = foreach ($turn in $turns) {
        $speaker, $keyword, $text = $turn
        $voice.SelectVoice($voices[$speaker - 1])
        $stream = New-Object System.IO.MemoryStream
        $voice.SetOutputToAudioStream($stream, $format)
        $voice.Speak($text)
        $voice.SetOutputToNull()
        $pcm = $stream.ToArray()
        $stream.Dispose()

        # Trim variable pauses from SAPI, then separate turns by exactly 700 ms.
        $start = 0
        $end = $pcm.Length
        while ($start -lt $end -and [Math]::Abs([int][BitConverter]::ToInt16($pcm, $start)) -lt 40) { $start += 2 }
        while ($end -gt $start -and [Math]::Abs([int][BitConverter]::ToInt16($pcm, $end - 2)) -lt 40) { $end -= 2 }
        if ($start -eq $end) { throw 'Empty utterance' }
        if ($audio.Length) { $audio.Write($silence, 0, $silence.Length) }
        $startMs = [int]($audio.Length / 32)
        $audio.Write($pcm, $start, $end - $start)
        [pscustomobject]@{ speaker = $speaker; startMs = $startMs; endMs = [int]($audio.Length / 32); keyword = $keyword; text = $text }
    }
} finally {
    $voice.Dispose()
}

$file = [IO.Path]::GetFullPath($OutputPath)
[void][IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($file))
$writer = New-Object IO.BinaryWriter([IO.File]::Create($file))
try {
    $writer.Write([Text.Encoding]::ASCII.GetBytes('RIFF'))
    $writer.Write([int](36 + $audio.Length))
    $writer.Write([Text.Encoding]::ASCII.GetBytes('WAVEfmt '))
    $writer.Write([int]16)
    $writer.Write([int16]1)
    $writer.Write([int16]1)
    $writer.Write([int]16000)
    $writer.Write([int]32000)
    $writer.Write([int16]2)
    $writer.Write([int16]16)
    $writer.Write([Text.Encoding]::ASCII.GetBytes('data'))
    $writer.Write([int]$audio.Length)
    $writer.Write($audio.ToArray())
} finally {
    $writer.Dispose()
    $audio.Dispose()
}
[IO.File]::WriteAllText([IO.Path]::ChangeExtension($file, '.json'), ($reference | ConvertTo-Json))
