import { ItemStack, system } from "@minecraft/server";
import {
  TC_SILK_LIST,
  TC_FORTUNE_LIST,
  TC_CROP_REPLANT_MAP,
  JUNK_BLOCKS,
  TC_DOOR_BLOCKS,
} from "./tc_registry.js";
/**
 * @copyright  (c) 2026 ToanCao. All rights reserved.
 * @author     ToanCao
 * @link       https://www.curseforge.com/members/toancao/projects
 * @contact    likavn1919@gmail.com
 * @license    Individual License
 */
/**
 * MAIN BREAK LOGIC
 */

export function TC_BreakBlockLogic(
  dimension,
  pos,
  blockId,
  tool,
  targetPos,
  settings,
) {
  if (settings?.passiveVeinFlow?.includes("farm"))
    if (TC_TryReplant(dimension, pos, blockId, settings)) {
      system.runTimeout(() => {
        TC_MagnetItems(dimension, pos, targetPos);
      }, 2);
      return;
    }

  if (!tool) {
    runFallbackDestroy(dimension, pos, targetPos);
    return;
  }

  const enchant = tool.getComponent("enchantable");
  const hasSilk =
    enchant?.hasEnchantment("silk_touch") ||
    enchant?.hasEnchantment("minecraft:silk_touch");

  const fortLvl =
    (
      enchant?.getEnchantment("fortune") ||
      enchant?.getEnchantment("minecraft:fortune")
    )?.level || 0;

  // 1️⃣ SILK TOUCH
  if (hasSilk && TC_SILK_LIST.includes(blockId)) {
    if (safeSpawnItem(dimension, blockId, 1, targetPos)) {
      dimension.setBlockType(pos, "minecraft:air");
      return;
    }
  }
  if (
    !hasSilk &&
    (blockId === "minecraft:ice" || blockId === "minecraft:frosted_ice")
  ) {
    dimension.setBlockType(pos, "minecraft:water");
    // Sau khi biến thành nước, vẫn gọi Magnet để hút các vật phẩm rơi ra xung quanh (nếu có)
    system.runTimeout(() => {
      TC_MagnetItems(dimension, pos, targetPos);
    }, 2);
    return;
  }

  // 2️⃣ FORTUNE
  if (fortLvl > 0 && TC_FORTUNE_LIST[blockId]) {
    const data = TC_FORTUNE_LIST[blockId];
    let count = Math.floor(Math.random() * (fortLvl + 1)) + 1;

    if (data.min !== undefined && data.max !== undefined) {
      const base =
        Math.floor(Math.random() * (data.max - data.min + 1)) + data.min;
      count = base * (Math.floor(Math.random() * fortLvl) + 1);
    }

    if (safeSpawnItem(dimension, data.id, count, targetPos)) {
      dimension.setBlockType(pos, "minecraft:air");
      return;
    }
  }

  // 3️⃣ DEFAULT DESTROY
  runFallbackDestroy(dimension, pos, targetPos);
}

export function TC_HandleSafeTunnel(player, pos, settings) {
  if (!settings.passiveVeinFlow?.includes("safe_tunnel")) return;

  const dim = player.dimension;
  const inventory = player.getComponent("minecraft:inventory").container;

  // 6 hướng xung quanh block vừa đào
  const sideOffsets = [
    { x: 0, y: 1, z: 0 }, // Trên
    { x: 0, y: -1, z: 0 }, // Dưới
    { x: 1, y: 0, z: 0 }, // Đông
    { x: -1, y: 0, z: 0 }, // Tây
    { x: 0, y: 0, z: 1 }, // Nam
    { x: 0, y: 0, z: -1 }, // Bắc
  ];

  for (const off of sideOffsets) {
    const sidePos = { x: pos.x + off.x, y: pos.y + off.y, z: pos.z + off.z };
    const sideBlock = dim.getBlock(sidePos);

    // Kiểm tra nếu là nước hoặc lava (bao gồm cả dòng chảy)
    if (sideBlock && sideBlock.isLiquid) {
      // Tìm block "rác" trong túi đồ
      let fillSlot = -1;
      let fillTypeId = "";

      for (let i = 0; i < inventory.size; i++) {
        const item = inventory.getItem(i);
        if (item && JUNK_BLOCKS.includes(item.typeId)) {
          fillSlot = i;
          fillTypeId = item.typeId;
          break;
        }
      }

      // Nếu tìm thấy block rác, tiến hành lấp
      if (fillSlot !== -1) {
        dim.setBlockType(sidePos, fillTypeId);
        player.playSound("use.stone");

        // Trừ số lượng block trong inventory
        const stack = inventory.getItem(fillSlot);
        if (stack.amount > 1) {
          stack.amount--;
          inventory.setItem(fillSlot, stack);
        } else {
          inventory.setItem(fillSlot, undefined);
        }
      }
    }
  }
}
/**
 * 🌾 AUTO FARM – CORE LOGIC
 * KHÔNG destroy crop → GIỮ farmland → reset growth
 */
function TC_TryReplant(dim, pos, blockId, settings) {
  if (!settings?.passiveVeinFlow?.includes("farm")) return false;

  const cropInfo = TC_CROP_REPLANT_MAP[blockId];
  if (!cropInfo) return false;

  try {
    const block = dim.getBlock(pos);
    if (!block) return false;

    const growth = block.permutation.getState(cropInfo.state);
    if (growth !== cropInfo.max) return false;

    // 1️⃣ Spawn loot thủ công (KHÔNG destroy)
    spawnCropLoot(dim, blockId, pos);

    // 2️⃣ Reset growth về 0 (replant)
    system.run(() => {
      const b = dim.getBlock(pos);
      if (!b) return;
      b.setPermutation(b.permutation.withState(cropInfo.state, 0));
    });

    return true;
  } catch {
    return false;
  }
}

/**
 * 🌾 SPAWN LOOT CROP (VANILLA-LIKE)
 */
function spawnCropLoot(dim, blockId, pos) {
  const lootMap = {
    "minecraft:wheat": [
      { id: "minecraft:wheat", min: 1, max: 1 },
      { id: "minecraft:wheat_seeds", min: 1, max: 3 },
    ],
    "minecraft:carrots": [{ id: "minecraft:carrot", min: 1, max: 4 }],
    "minecraft:potatoes": [{ id: "minecraft:potato", min: 1, max: 4 }],
    "minecraft:beetroot": [
      { id: "minecraft:beetroot", min: 1, max: 1 },
      { id: "minecraft:beetroot_seeds", min: 1, max: 3 },
    ],
    "minecraft:nether_wart": [{ id: "minecraft:nether_wart", min: 2, max: 4 }],
    "minecraft:cocoa": [{ id: "minecraft:cocoa_beans", min: 2, max: 3 }],
  };

  const drops = lootMap[blockId];
  if (!drops) return;

  for (const d of drops) {
    const amount = Math.floor(Math.random() * (d.max - d.min + 1)) + d.min;
    dim.spawnItem(new ItemStack(d.id, amount), {
      x: pos.x + 0.5,
      y: pos.y + 0.5,
      z: pos.z + 0.5,
    });
  }
}

/**
 * SAFE SPAWN ITEM
 */
function safeSpawnItem(dim, id, count, pos) {
  try {
    dim.spawnItem(new ItemStack(id, Math.max(1, count)), pos);
    return true;
  } catch {
    return false;
  }
}

/**
 * DEFAULT DESTROY (NON-CROP)
 */
function runFallbackDestroy(dim, pos, targetPos) {
  try {
    dim.runCommand(`setblock ${pos.x} ${pos.y} ${pos.z} air destroy`);
  } catch {}

  system.runTimeout(() => {
    TC_MagnetItems(dim, pos, targetPos);
  }, 2);
}

/**
 * 🧲 ITEM MAGNET
 */
function TC_MagnetItems(dim, pos, targetPos) {
  try {
    const items = dim.getEntities({
      type: "minecraft:item",
      location: {
        x: pos.x + 0.5,
        y: pos.y + 0.5,
        z: pos.z + 0.5,
      },
      maxDistance: 2.0,
    });

    for (const item of items) {
      item.teleport(targetPos);
      item.clearVelocity();
    }
  } catch {}
}

export function TC_TryPlaceTorch(player, pos, settings) {
  const pattern = settings.miningPattern;
  // Chỉ chạy với các mode đào đường thẳng/tunnel
  if (
    !pattern.includes("tunnel") &&
    !pattern.includes("strip") &&
    !pattern.includes("line")
  )
    return;

  // Khoảng cách đặt: mỗi 8 block (theo logic gốc của bạn)
  if (settings.totalMined % 8 !== 0) return;

  const dim = player.dimension;
  const inventory = player.getComponent("minecraft:inventory").container;

  // Tìm đuốc trong túi đồ
  let torchSlot = -1;
  for (let i = 0; i < inventory.size; i++) {
    const item = inventory.getItem(i);
    if (item?.typeId === "minecraft:torch") {
      torchSlot = i;
      break;
    }
  }
  if (torchSlot === -1) return;

  system.runTimeout(() => {
    if (!player.isValid) return;

    const currentBlock = dim.getBlock(pos);
    // Nếu vị trí không trống (vẫn còn block hoặc chất lỏng) thì không đặt
    if (!currentBlock || (!currentBlock.isAir && !currentBlock.isLiquid))
      return;

    // --- LOGIC ƯU TIÊN SÀN ---
    let finalCanPlace = false;

    // 1. Kiểm tra dưới chân (y - 1)
    const floorBlock = dim.getBlock({ x: pos.x, y: pos.y - 1, z: pos.z });
    if (floorBlock && !floorBlock.isAir && !floorBlock.isLiquid) {
      finalCanPlace = true;
    }

    // 2. Nếu sàn không đặt được, kiểm tra 4 mặt tường xung quanh
    if (!finalCanPlace) {
      const wallOffsets = [
        { x: 0, y: 0, z: 1 },
        { x: 0, y: 0, z: -1 },
        { x: 1, y: 0, z: 0 },
        { x: -1, y: 0, z: 0 },
      ];

      for (const off of wallOffsets) {
        const sideBlock = dim.getBlock({
          x: pos.x + off.x,
          y: pos.y + off.y,
          z: pos.z + off.z,
        });
        if (sideBlock && !sideBlock.isAir && !sideBlock.isLiquid) {
          finalCanPlace = true;
          break;
        }
      }
    }

    // --- TIẾN HÀNH ĐẶT ĐUỐC ---
    if (finalCanPlace) {
      dim.setBlockType(pos, "minecraft:torch");

      // Trừ số lượng đuốc
      const torchStack = inventory.getItem(torchSlot);
      if (torchStack) {
        if (torchStack.amount > 1) {
          torchStack.amount--;
          inventory.setItem(torchSlot, torchStack);
        } else {
          inventory.setItem(torchSlot, undefined);
        }
      }
    }
  }, 2);
}
// --- TRONG tc_mining_logic.js ---
export function TC_HandleDoubleDoor(player, block, settings) {
  if (!settings.passiveVeinFlow?.includes("double_door")) return;

  const dim = player.dimension;
  let baseBlock = block;

  // 1. Nếu click vào nửa trên, nhảy xuống nửa dưới để lấy data chính xác
  if (baseBlock.permutation.getState("upper_block_bit")) {
    baseBlock = dim.getBlock({
      x: block.location.x,
      y: block.location.y - 1,
      z: block.location.z,
    });
  }

  if (!baseBlock || !TC_DOOR_BLOCKS.includes(baseBlock.typeId)) return;

  const isOpen = baseBlock.permutation.getState("open_bit");
  const direction = baseBlock.permutation.getState("direction");

  // 2. Tìm các khối xung quanh
  const sideOffsets = [
    { x: 1, z: 0 },
    { x: -1, z: 0 },
    { x: 0, z: 1 },
    { x: 0, z: -1 },
  ];

  for (const off of sideOffsets) {
    const sidePos = {
      x: baseBlock.location.x + off.x,
      y: baseBlock.location.y,
      z: baseBlock.location.z + off.z,
    };
    const sideBlock = dim.getBlock(sidePos);

    if (sideBlock && TC_DOOR_BLOCKS.includes(sideBlock.typeId)) {
      const sidePerm = sideBlock.permutation;

      // Chỉ đồng bộ nếu: Cùng hướng quay (direction) và khác trạng thái mở (open_bit)
      // Điều này tránh việc click 1 cái mà cả 4 cái cửa xung quanh đều mở loạn xạ
      if (
        sidePerm.getState("direction") === direction &&
        sidePerm.getState("open_bit") !== isOpen
      ) {
        // Sử dụng system.run để tránh lỗi "Block is not valid" trong 1 số trường hợp
        system.run(() => {
          sideBlock.setPermutation(sidePerm.withState("open_bit", isOpen));
        });
      }
    }
  }
}
