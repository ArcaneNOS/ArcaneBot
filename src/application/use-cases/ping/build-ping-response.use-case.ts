export interface PingMetrics {
  readonly gatewayLatencyMs: number;
  readonly roundTripLatencyMs: number;
}

export class BuildPingResponseUseCase {
  public execute(metrics: PingMetrics): string {
    return [
      "Pong.",
      `Gateway latency: ${metrics.gatewayLatencyMs}ms`,
      `Round-trip latency: ${metrics.roundTripLatencyMs}ms`
    ].join("\n");
  }
}
