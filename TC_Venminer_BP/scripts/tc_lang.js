// TC_SYSTEM - LANGUAGE PROVIDER
import de_DE from "./langs_100/de_DE.js";
import en_US from "./langs_100/en_US.js";
import es_MX from "./langs_100/es_MX.js";
import fr_FR from "./langs_100/fr_FR.js";
import id_ID from "./langs_100/id_ID.js";
import it_IT from "./langs_100/it_IT.js";
import ja_JP from "./langs_100/ja_JP.js";
import ko_KR from "./langs_100/ko_KR.js";
import pl_PL from "./langs_100/pl_PL.js";
import pt_BR from "./langs_100/pt_BR.js";
import ru_RU from "./langs_100/ru_RU.js";
import th_TH from "./langs_100/th_TH.js";
import tr_TR from "./langs_100/tr_TR.js";
import vi_VN from "./langs_100/vi_VN.js";
import zh_CN from "./langs_100/zh_CN.js";
/**
 * @copyright  (c) 2026 ToanCao. All rights reserved.
 * @author     ToanCao
 * @link       https://www.curseforge.com/members/toancao/projects
 * @contact    likavn1919@gmail.com
 * @license    Individual License
 */
const LANG_DB = {
  de_DE: de_DE,
  en_US: en_US,
  es_MX: es_MX,
  fr_FR: fr_FR,
  id_ID: id_ID,
  it_IT: it_IT,
  ja_JP: ja_JP,
  ko_KR: ko_KR,
  pl_PL: pl_PL,
  pt_BR: pt_BR,
  ru_RU: ru_RU,
  th_TH: th_TH,
  tr_TR: tr_TR,
  vi_VN: vi_VN,
  zh_CN: zh_CN,
};
function TC_Transform(raw) {
  const result = {};
  for (const fullKey in raw) {
    if (fullKey.includes("___")) {
      const [group, key] = fullKey.split("___");
      if (!result[group]) result[group] = {};
      result[group][key] = raw[fullKey];
    } else {
      // Giữ lại các key không có dấu gạch dưới (nếu có)
      result[fullKey] = raw[fullKey];
    }
  }
  return result;
}

export function TC_GetLang(langCode) {
  // Lấy bản dịch gốc (phẳng)
  let rawData = en_US;
  if (langCode && langCode !== "en_US" && LANG_DB[langCode]) {
    rawData = mergeDeep(en_US, LANG_DB[langCode]);
  }

  // Chuyển đổi sang cấu trúc lồng nhau để truy cập dễ dàng
  return TC_Transform(rawData);
}

// Giữ nguyên mergeDeep như cũ
function mergeDeep(base, target) {
  if (!target) return base;
  let result = { ...base };
  for (const key in target) {
    if (target[key] !== undefined) result[key] = target[key];
  }
  return result;
}
