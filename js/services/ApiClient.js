const BASE_URL = "http://localhost:8080/TicTacToeServer/tictactoeserver";

export class ApiClient {
  static async getData(endpoint, params = {}, options = {}) {
    const queryParams = new URLSearchParams(params);
    const url = `${BASE_URL}/${endpoint}?${queryParams}`;

    const response = await fetch(url, {
      method: "GET",
      headers: {
        Accept: "application/json",
      },
      ...options,
    });

    if (!response.ok) {
      throw new Error(`Request failed (${response.status}): ${url}`);
    }

    return response.text();
  }
}
