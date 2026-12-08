import nats, { Stan, StanOptions } from "node-nats-streaming";

class NatsWrapper {
  private _client?: Stan;
  private _connected = false;
  private _closing = false;

  get client(): Stan {
    if (!this._client) {
      throw new Error("Cannot access the NATS client before it is initialized");
    }

    return this._client;
  }

  get isClosing(): boolean {
    return this._closing;
  }

  get isConnected(): boolean {
    return this._connected;
  }

  async connect(
    clusterId: string,
    clientId: string,
    options: StanOptions
  ): Promise<void> {
    this._closing = false;
    this._client = nats.connect(clusterId, clientId, options);

    await new Promise<void>((resolve, reject) => {
      this.client.on("connect", () => {
        this._connected = true;
        resolve();
      });
      this.client.on("error", reject);
      this.client.on("close", () => {
        this._connected = false;
      });
    });
  }

  close(): void {
    this._closing = true;
    this._connected = false;
    this._client?.close();
  }
}

export const natsWrapper = new NatsWrapper();
