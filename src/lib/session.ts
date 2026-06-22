const DEVICE_ID_KEY = "comanda_device_id";

/**
 * Retorna um identificador anônimo e persistente do dispositivo/navegador,
 * usado para que o cliente veja o histórico e o status dos próprios
 * pedidos sem precisar criar conta ou fazer login.
 */
export function getDeviceId(): string {
  if (typeof window === "undefined") return "server";

  let id = window.localStorage.getItem(DEVICE_ID_KEY);
  if (!id) {
    id = crypto.randomUUID();
    window.localStorage.setItem(DEVICE_ID_KEY, id);
  }
  return id;
}
