import assert from "node:assert/strict";
const mod = await import(process.cwd() + "/lib/shipping.ts");
const s = { originCep: "08010000", localEnabled: true, localText: "loc", pickupEnabled: true, pickupText: "ret", itemWeightG: 200, itemHeightCm: 4, itemWidthCm: 11, itemLengthCm: 16 };
assert.equal(mod.isSaoPauloCapital("08250-000"), true);
assert.equal(mod.isSaoPauloCapital("01310-100"), true);
assert.equal(mod.isSaoPauloCapital("09010-000"), false); // Santo André
assert.equal(mod.isSaoPauloCapital("20040-002"), false); // RJ
let sent: any = null;
globalThis.fetch = (async (url: string, init: any) => {
  sent = { url, body: JSON.parse(init.body), auth: init.headers.Authorization };
  return new Response(JSON.stringify([
    { id: 1, name: "PAC", price: "21.40", delivery_time: 6, company: { name: "Correios" } },
    { id: 2, name: "SEDEX", price: 35.9, delivery_time: 2, company: { name: "Correios" } },
    { id: 3, name: ".Package", has_error: true, error: "fora da área" },
  ]), { status: 200 });
}) as any;
// sem token: usa a tabela de referência (RJ, 2 itens de 200 g = 0,4 kg → faixa de 1 kg)
delete process.env.SUPERFRETE_TOKEN;
let o = await mod.shippingOptions(s, { cep: "20040002", street: "", district: "", city: "Rio de Janeiro", uf: "RJ" }, 2, 4000);
assert.deepEqual(o.map((x: any) => [x.id, x.priceCents]), [["tb-pac", 2192], ["tb-sedex", 3130]]);
// 1 item (0,2 kg) pra Grande SP: Mini Envios aparece e o SEDEX é o barato da Grande SP
o = await mod.shippingOptions(s, { cep: "07010000", street: "", district: "", city: "Guarulhos", uf: "SP" }, 1, 2000);
assert.deepEqual(o.map((x: any) => [x.id, x.priceCents]), [["pickup", 0], ["tb-sedex", 995], ["tb-mini", 1200], ["tb-pac", 1547]]);
// interior de SP: SEDEX mais caro
o = await mod.shippingOptions(s, { cep: "13010000", street: "", district: "", city: "Campinas", uf: "SP" }, 1, 2000);
assert.equal(o.find((x: any) => x.id === "tb-sedex").priceCents, 1902);
// estado desconhecido cai no "a combinar"
o = await mod.shippingOptions(s, { cep: "00000000", street: "", district: "", city: "?", uf: "XX" }, 1, 2000);
assert.deepEqual(o.map((x: any) => x.id), ["quote"]);
// com token: SP capital = combinar + retirar + PAC/SEDEX ordenados
process.env.SUPERFRETE_TOKEN = "tok-teste";
o = await mod.shippingOptions(s, { cep: "08250000", street: "", district: "", city: "São Paulo", uf: "SP" }, 3, 6000);
assert.deepEqual(o.map((x: any) => x.id), ["local", "pickup", "sf-1", "sf-2"]);
assert.equal(o[2].priceCents, 2140); assert.equal(o[3].priceCents, 3590); assert.equal(o[2].days, 6);
assert.equal(sent.url, "https://api.superfrete.com/api/v0/calculator");
assert.equal(sent.auth, "Bearer tok-teste");
assert.equal(sent.body.from.postal_code, "08010000"); assert.equal(sent.body.products[0].quantity, 3); assert.equal(sent.body.products[0].weight, 0.2);
// SuperFrete fora do ar: não trava, cai na tabela
globalThis.fetch = (async () => { throw new Error("down"); }) as any;
o = await mod.shippingOptions(s, { cep: "30130000", street: "", district: "", city: "BH", uf: "MG" }, 1, 2000);
assert.deepEqual(o.map((x: any) => x.id), ["tb-mini", "tb-pac", "tb-sedex"]);
console.log("frete: todos os testes passaram");
