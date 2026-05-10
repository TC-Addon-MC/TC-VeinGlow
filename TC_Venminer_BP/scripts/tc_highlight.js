/**
 * @copyright  (c) 2026 ToanCao. All rights reserved.
 * TC_HIGHLIGHT_MANAGER - Hệ thống quét và hiển thị khối
 */
import { world, EquipmentSlot } from "@minecraft/server";
import { TC_CONFIG } from "./tc_config.js";
import {
  TC_GetBlockCategory,
  TC_IsActivated,
  TC_IsBlockAllowed,
} from "./tc_requirements.js";
import { TC_GetPattern } from "./tc_modes.js";
import {
  TC_GetLocId,
  TC_DisplayActionBar,
  CONNECTION_OFFSETS,
} from "./tc_utils.js";
import { TC_GetPlayerSettings } from "./tc_player_manager.js";
import {
  TC_OUTLINE_STYLES,
  TC_LIQUIDS,
  TC_HOEBLOCK,
  SHOVELABLE_BLOCKS,
} from "./tc_registry.js";
import {
  TC_CheckModeActive,
  TC_ValidateMining,
  TC_RunChainBreak2,
} from "./tc_break_handler.js";

const BREAK_QUEUE = new Map();

class TCHighlightManager {
  createSession(player, blockType, location, face, direction, extras = {}) {
    const locId = TC_GetLocId(location);
    const session = {
      currentIndex: 0,
      blockCache: new Map(),
      blockType: blockType,
      lastToolTypeId: undefined,
      origin: location,
      queue: [[location, 0]],
      visited: new Set([locId]),
      blockSet: new Set([locId]),
      lightsMap: new Map(),
      faceMap: new Map(),
      isFinished: false,
      isMining: false,
      isBigTree: false,
      treeOrigin: undefined,
      treeLogId: undefined,
      leavesBroken: 0,
      saplingPlanted: false,
      scanFace: face,
      scanDir: direction || player.getViewDirection(),
      patternCalculated: false,
      startSlot: player.selectedSlotIndex,
      switchTimer: 0,
      isStopped: false,
      ...extras, // Cho phép ghi đè hoặc thêm các cờ riêng (isLiquid, isHoe,...)
    };

    this.sessions.set(player.id, session);
    return session;
  }
  // Thêm vào trong class TCHighlightManager trong file tc_highlight.js
  removeBlockHighlight(playerId, locId) {
    const session = this.sessions.get(playerId);
    if (!session) return;

    const entity = session.lightsMap.get(locId);
    if (entity && entity.isValid) {
      try {
        entity.remove();
      } catch (e) {}
    }
    session.lightsMap.delete(locId);
    session.blockSet.delete(locId);
    if (session.blockSet.size === 0) {
      const player = world.getAllPlayers().find((p) => p.id === playerId);
      if (player) player.onScreenDisplay.setActionBar("");
    }
  }
  constructor() {
    this.sessions = new Map();
    this.trackedEntities = new Set();
    this.lastHeavyCleanup = 0;
  }

  pushToQueue(playerId, data) {
    if (!BREAK_QUEUE.has(playerId)) BREAK_QUEUE.set(playerId, []);
    BREAK_QUEUE.get(playerId).push(data);
  }

  getQueue(playerId) {
    return BREAK_QUEUE.get(playerId) || [];
  }

  clearQueue(playerId) {
    BREAK_QUEUE.delete(playerId);
  }

  // Sửa lại hàm này trong class TCHighlightManager (tc_highlight.js)
  isValidLocation(loc, dimensionId = "minecraft:overworld") {
    if (dimensionId === "minecraft:nether") {
      return loc.y >= 0 && loc.y <= 127; // Nether bắt đầu từ 0
    }
    if (dimensionId === "minecraft:the_end") {
      return loc.y >= 0 && loc.y <= 255;
    }
    return loc.y >= -64 && loc.y <= 320; // Overworld
  }
  processBreakQueue(player, settings) {
    const queue = this.getQueue(player.id);
    if (queue.length === 0) return;

    let session = this.sessions.get(player.id);

    while (queue.length > 0) {
      const breakData = queue.shift();

      if (session?.isMining) continue;

      if (session && session.blockSet.has(breakData.locId)) {
        const blockList = Array.from(session.blockSet);

        TC_RunChainBreak2(
          player,
          blockList,
          breakData.typeId,
          breakData.pos,
          blockList.length,
        );

        continue;
      }
      const isHoeTarget =
        settings.passiveVeinFlow?.includes("vein_hoe") &&
        TC_HOEBLOCK.includes(breakData.typeId);
      const isShovelTarget =
        settings.passiveVeinFlow?.includes("vein_shovel") &&
        SHOVELABLE_BLOCKS.includes(breakData.typeId);

      if (
        TC_IsBlockAllowed(player, breakData.typeId, settings) &&
        TC_CheckModeActive(player, settings, breakData.typeId) &&
        TC_ValidateMining(player, breakData.typeId, settings)
      ) {
        // <--- THÊM DÒNG NÀY
        this.forceCreateSession(player, breakData, settings, {
          isHoe: isHoeTarget,
          isShovel: isShovelTarget,
        });
        this.forceCreateSession(player, breakData, settings);

        const newSession = this.sessions.get(player.id);
        const blockList = Array.from(newSession.blockSet);
        TC_RunChainBreak2(
          player,
          blockList,
          breakData.typeId,
          breakData.pos,
          blockList.length,
        );
      }
    }
  }

  forceCreateSession(player, breakData, settings, extraFlags = {}) {
    this.clearHighlights(player);

    const newSession = this.createSession(
      player,
      breakData.typeId,
      breakData.pos,
      undefined,
      player.getViewDirection(),
      extraFlags,
    );

    if (extraFlags.isHoe) {
      this.expandHoeSearch(player, newSession, settings.maxBlocks || 64);
    } else if (extraFlags.isShovel) {
      this.expandShovelSearch(player, newSession, settings.maxBlocks || 64);
    } else {
      this.expandSearch(
        player,
        newSession,
        settings.miningPattern,
        settings.maxBlocks,
      );
    }

    newSession.isFinished = true;
  }

  static getInstance() {
    if (!TCHighlightManager.instance) {
      TCHighlightManager.instance = new TCHighlightManager();
    }
    return TCHighlightManager.instance;
  }

  buildFaceMap(blockSet) {
    const faceMap = new Map();

    blockSet.forEach((locId) => {
      const parts = locId.split(",");
      const x = parseInt(parts[0]);
      const y = parseInt(parts[1]);
      const z = parseInt(parts[2]);

      const hiddenFaces = new Set();

      for (const offset of CONNECTION_OFFSETS) {
        const nx = x + offset.x;
        const ny = y + offset.y;
        const nz = z + offset.z;
        const nid = `${nx},${ny},${nz}`;

        if (blockSet.has(nid)) {
          hiddenFaces.add(offset.prop);
        }
      }

      faceMap.set(locId, hiddenFaces);
    });

    return faceMap;
  }

  isFullyEnclosed(hiddenFaces) {
    const n = hiddenFaces.has("tc:north");
    const s = hiddenFaces.has("tc:south");
    const e = hiddenFaces.has("tc:east");
    const w = hiddenFaces.has("tc:west");
    const u = hiddenFaces.has("tc:up");
    const d = hiddenFaces.has("tc:down");

    return (
      (n && s && e && w && u && d) ||
      (n && s && e && w) ||
      (n && s && u && d) ||
      (e && w && u && d)
    );
  }

  clearHighlights(player) {
    if (!player) return;
    const session = this.sessions.get(player.id);
    if (session) {
      player.onScreenDisplay.setActionBar("");
      if (session.lightsMap) {
        session.lightsMap.forEach((ent) => {
          if (ent && ent.isValid) {
            try {
              ent.remove();
            } catch (e) {}
          }
        });
      }
      if (session.blockCache) {
        session.blockCache.clear();
        session.blockCache = null;
      }
      this.sessions.delete(player.id);
    }
  }
  spawnOutline(player, location, hiddenFaces) {
    try {
      const settings = TC_GetPlayerSettings(player);
      const colorIdx = settings.outlineSettings?.colorIndex ?? 1;
      const styleConfig =
        TC_OUTLINE_STYLES[settings.outlineStyle] || TC_OUTLINE_STYLES[0];
      const entityId = styleConfig.entity;
      const entity = player.dimension.spawnEntity(entityId, {
        x: location.x + 0.5,
        y: location.y + 0.5,
        z: location.z + 0.5,
      });
      if (entity) {
        this.trackedEntities.add(entity);
        entity.setProperty("tc:style_id", colorIdx);
        const opacity = settings.outlineSettings?.opacity ?? 100;
        entity.setProperty("tc:opacity", opacity);

        hiddenFaces.forEach((prop) => {
          try {
            entity.setProperty(prop, false);
          } catch (e) {}
        });
      }
      return entity;
    } catch (e) {
      return null;
    }
  }

  updateOutline(entity, hiddenFaces, colorIdx, opacity) {
    if (!entity || !entity.isValid) return;
    try {
      entity.setProperty("tc:style_id", colorIdx);
      entity.setProperty("tc:opacity", opacity);
      for (const offset of CONNECTION_OFFSETS) {
        if (offset.prop) {
          entity.setProperty(offset.prop, true);
        }
      }
      hiddenFaces.forEach((prop) => {
        entity.setProperty(prop, false);
      });
    } catch (e) {}
  }

  getActiveToolMode(player) {
    const tool = player
      .getComponent("minecraft:equippable")
      ?.getEquipment(EquipmentSlot.Mainhand);
    if (!tool) return "none";

    if (tool.typeId.includes("_hoe")) return "hoe";
    if (tool.typeId.includes("_shovel")) return "shovel";
    if (tool.typeId === "minecraft:bucket") return "bucket";
    return "mining";
  }

  syncEntities(player, session) {
    if (!session || !session.blockSet || !session.faceMap) return;

    const settings = TC_GetPlayerSettings(player);
    const colorIdx = settings.outlineSettings?.colorIndex ?? 1;
    const opacity = settings.outlineSettings?.opacity ?? 100;

    session.blockSet.forEach((locId) => {
      const hiddenFaces = session.faceMap.get(locId);
      if (this.isFullyEnclosed(hiddenFaces)) {
        const entity = session.lightsMap.get(locId);
        if (entity && entity.isValid) {
          try {
            entity.remove();
          } catch (e) {}
        }
        session.lightsMap.delete(locId);
      } else {
        const entity = session.lightsMap.get(locId);
        if (entity && entity.isValid) {
          this.updateOutline(entity, hiddenFaces, colorIdx, opacity);
        } else {
          const parts = locId.split(",");
          const location = {
            x: parseInt(parts[0]),
            y: parseInt(parts[1]),
            z: parseInt(parts[2]),
          };
          const newEntity = this.spawnOutline(player, location, hiddenFaces);
          if (newEntity) {
            session.lightsMap.set(locId, newEntity);
          }
        }
      }
    });

    const toRemove = [];
    session.lightsMap.forEach((entity, locId) => {
      if (!session.blockSet.has(locId)) {
        if (entity && entity.isValid) {
          try {
            entity.remove();
          } catch (e) {}
        }
        toRemove.push(locId);
      }
    });
    /**
     * @copyright  (c) 2026 ToanCao. All rights reserved.
     * @author     ToanCao
     * @link       https://www.curseforge.com/members/toancao/projects
     * @contact    likavn1919@gmail.com
     * @license    Individual License
     */
    toRemove.forEach((locId) => session.lightsMap.delete(locId));
  }

  handleScanning(player, enableVisual = true) {
    if (!player?.isValid) return;

    const settings = TC_GetPlayerSettings(player);

    const tool = player
      .getComponent("minecraft:equippable")
      ?.getEquipment(EquipmentSlot.Mainhand);
    if (
      tool?.typeId === "minecraft:bucket" &&
      settings.passiveVeinFlow?.includes("bucket")
    ) {
      return;
    }

    if (
      tool?.typeId.includes("_hoe") &&
      settings.passiveVeinFlow?.includes("vein_hoe")
    ) {
      return;
    }

    // 3. Kiểm tra cho XẺNG (Shovel)
    if (
      tool?.typeId.includes("_shovel") &&
      settings.passiveVeinFlow?.includes("vein_shovel")
    ) {
      return;
    }

    let session = this.sessions.get(player.id);
    if (session && player.selectedSlotIndex !== session.startSlot) {
      this.clearHighlights(player);
      session = null;
    }
    if (session?.isMining) return;

    if (!TC_IsActivated(player, settings)) {
      this.clearHighlights(player);
      return;
    }

    let raycast;
    try {
      raycast = player.getBlockFromViewDirection({
        maxDistance: TC_CONFIG.MAX_DISTANCE,
      });
    } catch {
      return;
    }

    const currentBlock = raycast?.block;
    const currentLocId = currentBlock
      ? TC_GetLocId(currentBlock.location)
      : null;

    if (session && !session.isMining) {
      const isAutoMode = [
        "act_always",
        "act_tool_only",
        "act_no_tool",
      ].includes(settings.activationMode);

      if (
        !currentBlock ||
        currentBlock.typeId === "minecraft:air" ||
        !session.blockSet.has(currentLocId)
      ) {
        if (currentBlock && currentBlock.typeId !== "minecraft:air") {
          const isSameType = currentBlock.typeId === session.blockType;

          if (isAutoMode) {
            if (isSameType) {
              this.clearHighlights(player);
              session = null;
            } else {
              session.switchTimer = (session.switchTimer || 0) + 1;
              if (session.switchTimer >= 10) {
                this.clearHighlights(player);
                session = null;
              }
              return;
            }
          } else {
            if (isSameType) {
              if (!session.isMining) {
                this.clearHighlights(player);
                session = null;
              }
            } else {
              return;
            }
          }
        } else {
          if (isAutoMode) {
            this.clearHighlights(player);
            session = null;
          }
          return;
        }
      } else {
        session.switchTimer = 0;
      }
    }

    if (!session && currentBlock && currentBlock.typeId !== "minecraft:air") {
      if (!TC_IsBlockAllowed(player, currentBlock.typeId, settings)) return;
      if (!TC_GetBlockCategory(currentBlock.typeId)) return;

      session = this.createSession(
        player,
        currentBlock.typeId,
        currentBlock.location,
        raycast.face,
      );
    }

    if (!session) return;

    const prevSize = session.blockSet.size;

    if (
      !session.isFinished &&
      session.blockSet.size < TC_CONFIG.MAX_VEIN_SIZE
    ) {
      this.expandSearch(
        player,
        session,
        settings.miningPattern,
        settings.maxBlocks,
      );
      if (session.queue.length === 0) {
        session.isFinished = true;
      }
    }

    if (settings.outlineSettings?.showCount && !session.isMining) {
      const blockName = session.blockType.split(":")[1].replace(/_/g, " ");
      TC_DisplayActionBar(player, {
        type: session.isFinished ? "ready" : "scanning",
        current: session.blockSet.size,
        max: TC_CONFIG.MAX_VEIN_SIZE || 64,
        blockName,
      });
    }

    if (session.blockSet.size > prevSize || session.isFinished) {
      session.faceMap = this.buildFaceMap(session.blockSet);

      if (enableVisual) {
        this.syncEntities(player, session);
      } else {
        session.lightsMap.forEach((ent) => {
          if (ent?.isValid) {
            try {
              ent.remove();
            } catch {}
          }
        });
        session.lightsMap.clear();
      }
    }
  }

  /**
   * Quét highlight cho xô nước (Đã tích hợp Sneak check và enableOutline)
   */
  handleScanningBucket(player) {
    if (!player?.isValid) return;

    const settings = TC_GetPlayerSettings(player);
    // 1. Kiểm tra tính năng có bật không
    if (!settings.passiveVeinFlow?.includes("bucket")) return;

    // 2. KIỂM TRA CHẾ ĐỘ KÍCH HOẠT (Ví dụ: phải Sneak mới hiện)
    if (!TC_IsActivated(player, settings)) {
      const session = this.sessions.get(player.id);
      if (session && session.isLiquid) this.clearHighlights(player);
      return;
    }

    const inventory = player.getComponent("minecraft:inventory").container;
    const tool = player
      .getComponent("minecraft:equippable")
      ?.getEquipment(EquipmentSlot.Mainhand);
    const bucketTypes = [
      "minecraft:bucket",
      "minecraft:water_bucket",
      "minecraft:lava_bucket",
    ];

    // 3. Kiểm tra vật phẩm trên tay
    if (!bucketTypes.includes(tool?.typeId)) {
      const session = this.sessions.get(player.id);
      if (session && session.isLiquid) this.clearHighlights(player);
      return;
    }

    // 4. Kiểm tra số lượng xô trống
    let emptyBucketCount = 0;
    for (let i = 0; i < inventory.size; i++) {
      const item = inventory.getItem(i);
      if (item?.typeId === "minecraft:bucket") {
        emptyBucketCount += item.amount;
      }
    }

    if (emptyBucketCount <= 0) {
      this.clearHighlights(player);
      return;
    }

    const scanLimit = Math.min(emptyBucketCount, settings.maxBlocks || 64);
    let session = this.sessions.get(player.id);
    if (session?.isMining) return;

    const raycast = this.getTargetRaycast(player);
    const currentBlock = raycast?.block;
    const currentLocId = currentBlock
      ? TC_GetLocId(currentBlock.location)
      : null;

    // Logic dọn dẹp khi dời tâm ngắm
    if (session && session.isLiquid) {
      if (
        !currentBlock ||
        !TC_LIQUIDS.includes(currentBlock.typeId) ||
        !session.blockSet.has(currentLocId)
      ) {
        this.clearHighlights(player);
        session = null;
      }
    }

    if (!session && currentBlock && TC_LIQUIDS.includes(currentBlock.typeId)) {
      session = this.createSession(
        player,
        currentBlock.typeId,
        currentBlock.location,
        raycast.face,
        undefined,
        {
          isLiquid: true,
        },
      );
    }

    if (!session) return;

    if (!session.isFinished) {
      const mode = settings.miningPattern || "standard";

      if (mode.toLowerCase() === "standard") {
        // Quét loang tự nhiên (BFS)
        this.expandSearch(player, session, "standard", scanLimit, scanLimit);
      } else {
        // Quét theo hình dáng (Pattern)
        const patternOffsets = TC_GetPattern(
          mode,
          session.origin,
          session.scanFace,
          session.scanDir,
          scanLimit,
        );
        if (patternOffsets) {
          for (const offset of patternOffsets) {
            const targetPos = {
              x: session.origin.x + offset.x,
              y: session.origin.y + offset.y,
              z: session.origin.z + offset.z,
            };
            const locId = TC_GetLocId(targetPos);
            const block = this.getBlockCached(
              session,
              player.dimension,
              targetPos,
            );

            if (block && block.typeId === session.blockType) {
              try {
                if (block.permutation.getState("liquid_depth") === 0) {
                  session.blockSet.add(locId);
                }
              } catch (e) {}
            }
          }
        }
      }
      session.isFinished = true;
    }

    // 5. XỬ LÝ HIỂN THỊ (Outline & ActionBar)
    if (session.blockSet.size > 0) {
      session.faceMap = this.buildFaceMap(session.blockSet);

      // Tắt/Mở Outline dựa trên setting
      if (settings.enableOutline) {
        this.syncEntities(player, session);
      } else {
        session.lightsMap.forEach((ent) => {
          if (ent?.isValid) {
            try {
              ent.remove();
            } catch {}
          }
        });
        session.lightsMap.clear();
      }

      // Luôn hiện ActionBar để biết số lượng sẽ hút
      const blockName = session.blockType.split(":")[1].replace(/_/g, " ");
      TC_DisplayActionBar(player, {
        type: "ready",
        current: session.blockSet.size,
        max: scanLimit,
        blockName: blockName,
      });
    }
  }
  getBlockCached(session, dim, pos) {
    const key = `${pos.x},${pos.y},${pos.z}`;

    let block = session.blockCache.get(key);
    if (block) return block;

    try {
      block = dim.getBlock(pos);
      session.blockCache.set(key, block);
      return block;
    } catch {
      return null;
    }
  }
  expandSearch(player, session, mode, maxBlocks, blockliquid = -1) {
    const settings = TC_GetPlayerSettings(player);
    const limit = blockliquid > 1 ? blockliquid : TC_CONFIG.MAX_VEIN_SIZE;
    const lowerMode = mode.toLowerCase();
    const dimId = player.dimension.id;
    if (!lowerMode.startsWith("standard")) {
      if (session.patternCalculated) return;

      const patternOffsets = TC_GetPattern(
        mode,
        session.origin,
        session.scanFace,
        session.scanDir,
        limit,
      );
      if (!patternOffsets) return;

      const patternLookup = new Set(
        patternOffsets.map((o) => `${o.x},${o.y},${o.z}`),
      );

      const localQueue = [{ x: 0, y: 0, z: 0 }];
      const localVisited = new Set(["0,0,0"]);

      session.blockSet.clear();
      session.blockSet.add(TC_GetLocId(session.origin));

      while (localQueue.length > 0 && session.blockSet.size < limit) {
        const curr = localQueue.shift();

        for (let dx = -4; dx <= 4; dx++) {
          for (let dy = -4; dy <= 4; dy++) {
            for (let dz = -4; dz <= 4; dz++) {
              if (dx === 0 && dy === 0 && dz === 0) continue;

              const relPos = { x: curr.x + dx, y: curr.y + dy, z: curr.z + dz };
              const relKey = `${relPos.x},${relPos.y},${relPos.z}`;

              // Nếu khối này thuộc Pattern và chưa được xét
              if (patternLookup.has(relKey) && !localVisited.has(relKey)) {
                localVisited.add(relKey);

                const worldPos = {
                  x: session.origin.x + relPos.x,
                  y: session.origin.y + relPos.y,
                  z: session.origin.z + relPos.z,
                };

                if (!this.isValidLocation(worldPos, dimId)) continue;
                const dim = player.dimension;
                const nb = this.getBlockCached(session, dim, worldPos);
                // Kiểm tra nếu khối trùng khớp loại
                if (nb && nb.typeId === session.blockType) {
                  session.blockSet.add(TC_GetLocId(worldPos));
                  localQueue.push(relPos);
                }
              }
            }
          }
        }
      }
      session.patternCalculated = true;
      return;
    }

    const category = TC_GetBlockCategory(session.blockType);
    const isTree =
      category === "logs" && settings.passiveVeinFlow?.includes("tree");
    const tool = player
      .getComponent("minecraft:equippable")
      ?.getEquipment(EquipmentSlot.Mainhand);
    const isAxe = tool?.typeId.endsWith("_axe");

    const shape = isTree
      ? session.treeInfo?.shape || {
          max_branch: 4,
          log_up_diagonal: true,
          log_up_diagonal_side: true,
        }
      : null;
    for (let i = 0; i < TC_CONFIG.SPREAD_SPEED; i++) {
      if (session.queue.length === 0 || session.blockSet.size >= limit) break;
      if (session.isStopped) break;
      const queueData = session.queue.shift();
      const currentPos = Array.isArray(queueData) ? queueData[0] : queueData;
      const currentBranch = Array.isArray(queueData) ? queueData[1] : 0;
      const locId = TC_GetLocId(currentPos);
      if (!session.blockSet.has(locId)) {
        session.blockSet.add(locId);
      }
      let neighborsToCheck = [];
      if (isTree && shape) {
        // 1. Logic quét GỖ (Giữ nguyên cấu hình shape của bạn nhưng sửa lại branch)
        const logNeighbors = [
          {
            pos: { x: currentPos.x, y: currentPos.y + 1, z: currentPos.z },
            bInc: 0,
          }, // Lên luôn là 0
        ];

        if (!shape.max_branch || currentBranch < shape.max_branch) {
          // Các hướng ngang
          [
            { x: 1, z: 0 },
            { x: -1, z: 0 },
            { x: 0, z: 1 },
            { x: 0, z: -1 },
          ].forEach((s) =>
            logNeighbors.push({
              pos: {
                x: currentPos.x + s.x,
                y: currentPos.y,
                z: currentPos.z + s.z,
              },
              bInc: 1,
            }),
          );
        }

        // 2. Kiểm tra và thêm GỖ vào neighborsToCheck
        for (const n of logNeighbors) {
          const nid = TC_GetLocId(n.pos);
          if (session.visited.has(nid)) continue;

          const nb = this.getBlockCached(session, player.dimension, n.pos);
          if (nb && nb.typeId === session.blockType) {
            neighborsToCheck.push({
              pos: n.pos,
              branch: currentBranch + n.bInc,
            });
          }
        }

        // 3. Logic quét LÁ (Tách độc lập để lá có thể lan sang lá)
        if (settings.passiveVeinFlow?.includes("tree") && isAxe) {
          const leafOffsets = [
            { x: 1, y: 0, z: 0 },
            { x: -1, y: 0, z: 0 },
            { x: 0, y: 1, z: 0 },
            { x: 0, y: -1, z: 0 },
            { x: 0, y: 0, z: 1 },
            { x: 0, y: 0, z: -1 },
          ];

          for (const off of leafOffsets) {
            const nextPos = {
              x: currentPos.x + off.x,
              y: currentPos.y + off.y,
              z: currentPos.z + off.z,
            };
            const nid = TC_GetLocId(nextPos);
            if (session.visited.has(nid)) continue;

            const nb = this.getBlockCached(session, player.dimension, nextPos);
            if (nb && TC_GetBlockCategory(nb.typeId) === "leaves") {
              session.visited.add(nid);
              session.blockSet.add(nid);
              // QUAN TRỌNG: Đẩy trực tiếp vào queue chính để Lá tiếp tục tìm neighbors
              session.queue.push([nextPos, currentBranch]);
            }
          }
        }
      } else {
        const currentMode = mode.toLowerCase();

        for (let dx = -1; dx <= 1; dx++) {
          for (let dy = -1; dy <= 1; dy++) {
            for (let dz = -1; dz <= 1; dz++) {
              // bỏ qua block trung tâm
              if (dx === 0 && dy === 0 && dz === 0) continue;

              const contactType = Math.abs(dx) + Math.abs(dy) + Math.abs(dz);

              let allowed = false;

              // Standard V1 – chỉ tiếp xúc mặt (6)
              if (currentMode === "standard") {
                allowed = contactType === 1;
              }
              // Standard V2 – mặt + cạnh (18)
              else if (currentMode === "standard_v2") {
                allowed = contactType <= 2;
              }
              // Standard V3 – full 26
              else if (currentMode === "standard_v3") {
                allowed = contactType <= 3;
              }

              if (!allowed) continue;

              neighborsToCheck.push({
                pos: {
                  x: currentPos.x + dx,
                  y: currentPos.y + dy,
                  z: currentPos.z + dz,
                },
                branch: 0,
              });
            }
          }
        }
      }
      for (const neighbor of neighborsToCheck) {
        const nid = TC_GetLocId(neighbor.pos);
        if (!session.visited.has(nid)) {
          session.visited.add(nid);
          if (!this.isValidLocation(neighbor.pos, dimId)) continue;
          const nb = this.getBlockCached(
            session,
            player.dimension,
            neighbor.pos,
          );

          if (nb && nb.typeId === session.blockType) {
            if (session.isLiquid) {
              const depth = nb.permutation.getState("liquid_depth");
              if (depth !== 0) continue;
            }

            session.queue.push([neighbor.pos, neighbor.branch]);
          }
        }
      }
    }
  }

  cleanupOrphanedHighlights() {
    // Thu thập các ID đang còn hợp lệ (đang hiển thị) từ tất cả session
    const validIds = new Set();
    this.sessions.forEach((s) => {
      s.lightsMap?.forEach((ent) => {
        if (ent?.isValid) validIds.add(ent.id);
      });
    });

    // 1. DỌN RÁC NHẸ (Chạy thường xuyên & cực nhẹ)
    // Chỉ kiểm tra những Entity mà hệ thống đã ghi nhận lúc spawn
    for (const entity of this.trackedEntities) {
      if (!entity.isValid) {
        this.trackedEntities.delete(entity); // Nếu entity đã chết/bị xóa, bỏ khỏi danh sách
        continue;
      }

      // Nếu entity vẫn sống nhưng không nằm trong danh sách hợp lệ -> xóa nó
      if (!validIds.has(entity.id)) {
        try {
          entity.remove();
          this.trackedEntities.delete(entity);
        } catch (e) {}
      }
    }

    // 2. DỌN RÁC NẶNG BẰNG GETENTITIES (Chỉ chạy 5 phút/lần = 300,000 milliseconds)
    const now = Date.now();
    if (now - this.lastHeavyCleanup < 300000) return;

    // Cập nhật lại mốc thời gian
    this.lastHeavyCleanup = now;

    // Bắt đầu rà soát diện rộng để đề phòng lỗi rò rỉ (Orphan thực sự)
    const allEntityTypes = TC_OUTLINE_STYLES.map((s) => s.entity);
    for (const player of world.getAllPlayers()) {
      try {
        for (const typeId of allEntityTypes) {
          const nearby = player.dimension.getEntities({
            type: typeId,
            location: player.location,
            maxDistance: TC_CONFIG.MAX_DISTANCE + 10,
          });
          for (const entity of nearby) {
            if (!validIds.has(entity.id)) {
              try {
                entity.remove();
              } catch (e) {}
            }
          }
        }
      } catch (e) {}
    }
  }

  getTargetRaycast(player) {
    const equipment = player.getComponent("minecraft:equippable");
    const tool = equipment?.getEquipment(EquipmentSlot.Mainhand);
    const isBucket = tool?.typeId === "minecraft:bucket";

    try {
      const raycast = player.getBlockFromViewDirection({
        maxDistance: TC_CONFIG.MAX_DISTANCE,
        includeLiquidBlocks: isBucket,
      });

      if (!raycast?.block) return null;

      if (isBucket) {
        const typeId = raycast.block.typeId;
        // Sửa: Kiểm tra dựa trên danh sách TC_LIQUIDS thay vì chỉ water
        if (TC_LIQUIDS.includes(typeId)) {
          return raycast;
        }
        return null;
      }

      return raycast;
    } catch {
      return null;
    }
  }

  handleScanningHoe(player) {
    if (!player?.isValid) return;
    const settings = TC_GetPlayerSettings(player);

    // 1. Kiểm tra tính năng và trạng thái kích hoạt
    if (
      !settings.passiveVeinFlow?.includes("vein_hoe") ||
      !TC_IsActivated(player, settings)
    ) {
      const session = this.sessions.get(player.id);
      if (session && session.isHoe) this.clearHighlights(player);
      return;
    }

    // 2. Kiểm tra dụng cụ cầm trên tay
    const tool = player
      .getComponent("minecraft:equippable")
      ?.getEquipment(EquipmentSlot.Mainhand);
    if (!tool?.typeId.includes("_hoe")) {
      const session = this.sessions.get(player.id);
      if (session && session.isHoe) this.clearHighlights(player);
      return;
    }

    const raycast = player.getBlockFromViewDirection({
      maxDistance: TC_CONFIG.MAX_DISTANCE,
    });
    const currentBlock = raycast?.block;
    const currentLocId = currentBlock
      ? TC_GetLocId(currentBlock.location)
      : null;
    let session = this.sessions.get(player.id);
    if (session?.isMining) return;
    // --- 3. LOGIC GIỮ HIGHLIGHT (Tránh nhấp nháy và lỗi crash) ---
    if (session && session.isHoe && !session.isMining) {
      // Nếu tâm ngắm rời khỏi vùng blockSet hoặc nhìn lên trời
      if (!currentBlock || !session.blockSet.has(currentLocId)) {
        if (currentBlock && TC_HOEBLOCK.includes(currentBlock.typeId)) {
          // Nếu nhìn vào block cuốc được nhưng khác vị trí -> Đợi 10 tick mới đổi vùng mới
          session.switchTimer = (session.switchTimer || 0) + 1;
          if (session.switchTimer >= 10) {
            this.clearHighlights(player);
            session = null;
          }
          return; // Giữ nguyên highlight cũ trong thời gian chờ
        } else {
          // Nếu nhìn vào không trung hoặc block không hợp lệ -> Xóa ngay
          this.clearHighlights(player);
          session = null;
        }
      } else {
        session.switchTimer = 0; // Reset nếu quay lại đúng vùng đang highlight
      }
    }
    if (!session && currentBlock && TC_HOEBLOCK.includes(currentBlock.typeId)) {
      if (!this.isValidLocation(currentBlock.location, player.dimension.id))
        return;

      // Thay thế toàn bộ object cũ bằng hàm này
      session = this.createSession(
        player,
        currentBlock.typeId,
        currentBlock.location,
        raycast.face,
        undefined,
        {
          isHoe: true,
        },
      );
    }

    if (!session) return;

    if (!session.isFinished) {
      const limit = TC_CONFIG.MAX_VEIN_SIZE || 64;
      const mode = settings.miningPattern || "standard";

      if (mode.toLowerCase() === "standard") {
        this.expandHoeSearch(player, session, limit);
        if (session.queue.length === 0 || session.blockSet.size >= limit) {
          session.isFinished = true;
        }
      } else {
        const patternOffsets = TC_GetPattern(
          mode,
          session.origin,
          session.scanFace,
          session.scanDir,
          limit,
        );
        if (patternOffsets) {
          for (const offset of patternOffsets) {
            const targetPos = {
              x: session.origin.x + offset.x,
              y: session.origin.y + offset.y,
              z: session.origin.z + offset.z,
            };
            const locId = TC_GetLocId(targetPos);
            if (!this.isValidLocation(targetPos, player.dimension.id)) continue;
            // Kiểm tra xem block tại vị trí pattern có cuốc được không
            const block = this.getBlockCached(
              session,
              player.dimension,
              targetPos,
            );
            if (block && TC_HOEBLOCK.includes(block.typeId)) {
              const abovePos = {
                x: targetPos.x,
                y: targetPos.y + 1,
                z: targetPos.z,
              };
              const above = this.getBlockCached(
                session,
                player.dimension,
                abovePos,
              );
              if (
                above &&
                (above.isAir || above.typeId === "minecraft:snow_layer")
              ) {
                session.blockSet.add(locId);
              }
            }
          }
        }
        session.isFinished = true;
      }
    }

    if (session.blockSet.size > 0) {
      session.faceMap = this.buildFaceMap(session.blockSet);
      this.syncEntities(player, session);
    }
  }

  expandHoeSearch(player, session, limit) {
    let step = 0;
    const dimId = player.dimension.id;
    const MAX_PER_TICK = TC_CONFIG.SPREAD_SPEED;
    while (
      !session.isStopped &&
      session.queue.length > 0 &&
      session.blockSet.size < limit &&
      step < MAX_PER_TICK
    ) {
      const [currentPos] = session.queue.shift();
      const dirs = [
        { x: 1, z: 0 },
        { x: -1, z: 0 },
        { x: 0, z: 1 },
        { x: 0, z: -1 },
        { x: 1, z: 1 },
        { x: 1, z: -1 },
        { x: -1, z: 1 },
        { x: -1, z: -1 },
      ];

      for (const d of dirs) {
        const nextPos = {
          x: currentPos.x + d.x,
          y: currentPos.y,
          z: currentPos.z + d.z,
        };
        if (!this.isValidLocation(nextPos, dimId)) continue;
        const nid = TC_GetLocId(nextPos);
        if (session.visited.has(nid)) continue;
        session.visited.add(nid);

        const nb = this.getBlockCached(session, player.dimension, nextPos);
        if (nb && TC_HOEBLOCK.includes(nb.typeId)) {
          const abovePos = { x: nextPos.x, y: nextPos.y + 1, z: nextPos.z };
          // Chỉ getBlock khi tọa độ y+1 vẫn nằm trong giới hạn cho phép
          if (this.isValidLocation(abovePos, player.dimension.id)) {
            const above = this.getBlockCached(
              session,
              player.dimension,
              abovePos,
            );
            if (
              above &&
              (above.isAir || above.typeId === "minecraft:snow_layer")
            ) {
              session.blockSet.add(nid);
              session.queue.push([nextPos, 0]);
            }
          }
        }
      }

      step++;
    }
  }
  handleScanningShovel(player) {
    if (!player?.isValid) return;
    const settings = TC_GetPlayerSettings(player);
    if (
      !settings.passiveVeinFlow?.includes("vein_shovel") ||
      !TC_IsActivated(player, settings)
    ) {
      const session = this.sessions.get(player.id);
      if (session && session.isShovel) this.clearHighlights(player);
      return;
    }

    const tool = player
      .getComponent("minecraft:equippable")
      ?.getEquipment(EquipmentSlot.Mainhand);
    if (!tool?.typeId.includes("_shovel")) {
      const session = this.sessions.get(player.id);
      if (session && session.isShovel) this.clearHighlights(player);
      return;
    }

    const raycast = player.getBlockFromViewDirection({
      maxDistance: TC_CONFIG.MAX_DISTANCE,
    });
    const currentBlock = raycast?.block;
    const currentLocId = currentBlock
      ? TC_GetLocId(currentBlock.location)
      : null;
    let session = this.sessions.get(player.id);

    // --- LOGIC GIỐNG handleScanning ---
    if (session && session.isShovel && !session.isMining) {
      // Nếu nhìn ra ngoài hoặc nhìn khối khác
      if (!currentBlock || !session.blockSet.has(currentLocId)) {
        if (currentBlock && SHOVELABLE_BLOCKS.includes(currentBlock.typeId)) {
          // Nếu cùng là loại xẻng được nhưng khác khối/loại, dùng timer để tránh nhảy liên tục
          session.switchTimer = (session.switchTimer || 0) + 1;
          if (session.switchTimer >= 10) {
            this.clearHighlights(player);
            session = null;
          }
          return; // Giữ lại highlight cũ cho đến khi đủ 10 tick
        } else {
          // Nếu nhìn lên trời hoặc khối không xẻng được, xóa ngay (hoặc giữ tùy ý)
          this.clearHighlights(player);
          session = null;
        }
      } else {
        session.switchTimer = 0; // Reset nếu nhìn lại vào vùng highlight
      }
    }

    // Khởi tạo session mới nếu chưa có
    if (
      !session &&
      currentBlock &&
      SHOVELABLE_BLOCKS.includes(currentBlock.typeId)
    ) {
      if (!this.isValidLocation(currentBlock.location, player.dimension.id))
        return;

      session = this.createSession(
        player,
        currentBlock.typeId,
        currentBlock.location,
        raycast.face,
        undefined,
        {
          isShovel: true,
        },
      );
    }
    if (!session) return;
    if (!session.isFinished) {
      const limit = TC_CONFIG.MAX_VEIN_SIZE || 64;

      const mode = settings.miningPattern || "standard";

      if (mode.toLowerCase() === "standard") {
        this.expandShovelSearch(player, session, limit);
        if (session.queue.length === 0 || session.blockSet.size >= limit) {
          session.isFinished = true;
        }
      } else {
        const patternOffsets = TC_GetPattern(
          mode,
          session.origin,
          session.scanFace,
          session.scanDir,
          limit,
        );
        if (patternOffsets) {
          for (const offset of patternOffsets) {
            const targetPos = {
              x: session.origin.x + offset.x,
              y: session.origin.y + offset.y,
              z: session.origin.z + offset.z,
            };
            if (!this.isValidLocation(targetPos, player.dimension.id)) continue;
            const locId = TC_GetLocId(targetPos);
            const block = player.dimension.getBlock(targetPos);
            if (block && SHOVELABLE_BLOCKS.includes(block.typeId)) {
              const abovePos = {
                x: targetPos.x,
                y: targetPos.y + 1,
                z: targetPos.z,
              };

              if (this.isValidLocation(abovePos, player.dimension.id)) {
                const above = this.getBlockCached(
                  session,
                  player.dimension,
                  abovePos,
                );
                if (
                  above &&
                  (above.isAir || above.typeId === "minecraft:snow_layer")
                ) {
                  session.blockSet.add(locId);
                }
              }
            }
          }
        }
        session.isFinished = true;
      }
    }

    if (session.blockSet.size > 0) {
      session.faceMap = this.buildFaceMap(session.blockSet);
      this.syncEntities(player, session);
    }
  }
  expandShovelSearch(player, session, limit) {
    let step = 0;
    const dimId = player.dimension.id;
    const MAX_PER_TICK = TC_CONFIG.SPREAD_SPEED;
    while (
      !session.isStopped &&
      session.queue.length > 0 &&
      session.blockSet.size < limit &&
      step < MAX_PER_TICK
    ) {
      const [currentPos] = session.queue.shift();

      const dirs = [
        { x: 1, z: 0 },
        { x: -1, z: 0 },
        { x: 0, z: 1 },
        { x: 0, z: -1 },
        { x: 1, z: 1 },
        { x: 1, z: -1 },
        { x: -1, z: 1 },
        { x: -1, z: -1 },
      ];

      for (const d of dirs) {
        const nextPos = {
          x: currentPos.x + d.x,
          y: currentPos.y,
          z: currentPos.z + d.z,
        };
        if (!this.isValidLocation(nextPos, dimId)) continue;
        const nid = TC_GetLocId(nextPos);

        if (session.visited.has(nid)) continue;
        session.visited.add(nid);

        if (!this.isValidLocation(nextPos, dimId)) continue;

        const nb = this.getBlockCached(session, player.dimension, nextPos);

        if (nb && SHOVELABLE_BLOCKS.includes(nb.typeId)) {
          const abovePos = { x: nextPos.x, y: nextPos.y + 1, z: nextPos.z };
          const above = this.getBlockCached(
            session,
            player.dimension,
            abovePos,
          );

          if (
            above &&
            (above.isAir || above.typeId === "minecraft:snow_layer")
          ) {
            session.blockSet.add(nid);
            session.queue.push([nextPos, 0]);
          }
        }
      }

      step++;
    }
  }
}

export const highlightManager = TCHighlightManager.getInstance();
