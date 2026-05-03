import {
  AudioEngine,
  BasicReplayGainAnalyzer,
  InMemorySQLiteClient,
  NoopPlaybackBackend,
  SQLiteEQProfileStore
} from "./audio/index.js";

async function main(): Promise<void> {
  const dbClient = new InMemorySQLiteClient();
  const store = new SQLiteEQProfileStore(dbClient);
  const engine = new AudioEngine({
    profileStore: store,
    playbackBackend: new NoopPlaybackBackend(),
    replayGainAnalyzer: new BasicReplayGainAnalyzer(-14),
    options: { crossfadeSeconds: 4, enableSpatialByDefault: false }
  });

  await engine.init();
  engine.updateConnectedDevice({
    deviceId: "bt-airpods-pro",
    deviceName: "AirPods Pro",
    connectionType: "bluetooth",
    supportsTransparencyMode: true,
    channelCount: 2
  });

  const profile = engine.detectHeadset();
  console.log("Detected profile:", profile);

  await engine.setEQProfile("bt-airpods-pro");
  await engine.applyGain(3, -1.5);
  const rg = await engine.normalizeTrack("/music/track01.flac");
  console.log("ReplayGain:", rg);
}

main().catch((error) => {
  console.error(error);
});
