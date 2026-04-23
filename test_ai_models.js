const API_URL = "https://open.bigmodel.cn/api/paas/v4/models";
const ZHIPU_API_KEY = "5c1088d9f9e64ce697623ebfd20fed4a.k39juElpOu7M4jMF";

async function test() {
  try {
    const response = await fetch(API_URL, {
      method: "GET",
      headers: {
        "Authorization": `Bearer ${ZHIPU_API_KEY}`
      }
    });
    console.log("Status:", response.status);
    const data = await response.json();
    console.log("Models:", JSON.stringify(data, null, 2));
  } catch (err) {
    console.error("Error:", err);
  }
}

test();
