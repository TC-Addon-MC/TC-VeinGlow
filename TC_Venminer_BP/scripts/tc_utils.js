import { TC_GetLang } from "./tc_lang.js";
import { TC_GetPlayerSettings } from "./tc_player_manager.js";

export function TC_BuildDropdownData(list, currentId, getName) {
  const data = list.map((item) => {
    const id = typeof item === "object" ? item.id : item;
    return {
      id: String(id).trim(),
      name: getName ? getName(id) : id,
    };
  });

  const active = String(currentId ?? "").trim();

  const selected = data.find((d) => d.id === active);

  const sorted = selected
    ? [selected, ...data.filter((d) => d.id !== active)]
    : data;

  return {
    names: sorted.map((d) => d.name),
    data: sorted,
  };
}

export const TC_IdToPos = (id) => {
  const s = id.split(",");
  return { x: parseInt(s[0]), y: parseInt(s[1]), z: parseInt(s[2]) };
};

export const TC_GetLocId = (p) => {
  return `${Math.floor(p.x)},${Math.floor(p.y)},${Math.floor(p.z)}`;
};

export function TC_DisplayActionBar(player, data) {
  if (!player?.isValid) return;

  const settings = TC_GetPlayerSettings(player);
  if (settings.actionBarEnabled === false) {
    player.onScreenDisplay.setActionBar("");
    return;
  }

  const lang = TC_GetLang(settings.language || "en_US");
  const m = lang.mining;
  const s = settings.actionBarSettings || {
    percent: true,
    bar: true,
    count: true,
  };
  let msg = "";

  if (data.type === "mining") {
    const ratio = data.current / data.max;
    const percent = Math.floor(ratio * 100);
    const barLen = 5;
    const filled = Math.floor(ratio * barLen);

    // Tạo mảng các thành phần muốn hiển thị
    let parts = [];
    if (s.percent) parts.push(`§e${percent}%`);
    if (s.bar)
      parts.push(`§a${"█".repeat(filled)}§7${"░".repeat(barLen - filled)}`);
    if (s.count) parts.push(`§7(§f${data.current}§7/§f${data.max}§7)`);

    // Kết hợp lại thành 1 dòng duy nhất
    msg = `§l§6${m.action_mining} §r${parts.join(" ")}`;
  } else if (data.type === "scanning") {
    /**
     * @copyright  (c) 2026 ToanCao. All rights reserved.
     * @author     ToanCao
     * @link       https://www.curseforge.com/members/toancao/projects
     * @contact    likavn1919@gmail.com
     * @license    Individual License
     */
    const rawName = data.blockName
      ? data.blockName.split(":").pop().replace(/_/g, " ")
      : m.unit_block_single;

    const name = rawName.charAt(0).toUpperCase() + rawName.slice(1);
    const color = data.current >= data.max ? "§a" : "§6";

    msg =
      `§b${name}\n` +
      `${color}${m.action_scanned}: §f${data.current} §7/ §f${data.max}`;
  } else if (data.type === "finish") {
    msg = `§a${m.action_completed}: §f${data.max} ${m.unit_blocks}`;
  } else if (data.type === "stop") {
    msg = `§c${m.action_stopped}`;
  }

  player.onScreenDisplay.setActionBar(msg);
}

export const CONNECTION_OFFSETS = [
  { x: 0, y: 0, z: -1, prop: "tc:north", opposite: "tc:south" },
  { x: 0, y: 0, z: 1, prop: "tc:south", opposite: "tc:north" },
  { x: 1, y: 0, z: 0, prop: "tc:east", opposite: "tc:west" },
  { x: -1, y: 0, z: 0, prop: "tc:west", opposite: "tc:east" },
  { x: 0, y: 1, z: 0, prop: "tc:up", opposite: "tc:down" },
  { x: 0, y: -1, z: 0, prop: "tc:down", opposite: "tc:up" },
  { x: 1, y: 0, z: -1, prop: "tc:ne", opposite: "tc:sw" },
  { x: -1, y: 0, z: -1, prop: "tc:nw", opposite: "tc:se" },
  { x: 1, y: 0, z: 1, prop: "tc:se", opposite: "tc:nw" },
  { x: -1, y: 0, z: 1, prop: "tc:sw", opposite: "tc:ne" },
  { x: 0, y: 1, z: -1, prop: "tc:tn", opposite: "tc:bs" },
  { x: 0, y: -1, z: -1, prop: "tc:bn", opposite: "tc:ts" },
  { x: 0, y: 1, z: 1, prop: "tc:ts", opposite: "tc:bn" },
  { x: 0, y: -1, z: 1, prop: "tc:bs", opposite: "tc:tn" },
  { x: 1, y: 1, z: 0, prop: "tc:te", opposite: "tc:bw" },
  { x: 1, y: -1, z: 0, prop: "tc:be", opposite: "tc:tw" },
  { x: -1, y: 1, z: 0, prop: "tc:tw", opposite: "tc:be" },
  { x: -1, y: -1, z: 0, prop: "tc:bw", opposite: "tc:te" },
];

export function TC_HasItem(player, itemTypeId) {
  if (!player?.isValid) return false;

  // Truy cập component inventory của người chơi
  const inventory = player.getComponent("minecraft:inventory");
  if (!inventory?.container) return false;

  const container = inventory.container;

  // Duyệt qua tất cả các ô trong kho đồ
  for (let i = 0; i < container.size; i++) {
    const item = container.getItem(i);
    if (item && item.typeId === itemTypeId) {
      return true;
    }
  }
  return false;
}
