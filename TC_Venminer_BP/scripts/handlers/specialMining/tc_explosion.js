import { system, EquipmentSlot } from "@minecraft/server";
import { highlightManager } from "../../tc_highlight.js";
import { TC_IdToPos, TC_DisplayActionBar } from "../../tc_utils.js";
import { TC_CheckCanHarvest } from "../../tc_requirements.js";
import { TC_CONFIG } from "../../tc_config.js";
import {
  TC_ExecuteSingleBreak,
  TC_StopMining,
  TC_FinishMining,
  TC_RunChainBreak2,
} from "../tc_core_handler.js";

export function TC_ProcessMiningStepCluster(
  player,
  blockList,
  targetTypeId,
  magnetPos,
  initialCount,
  settings,
) {
  const CLUSTER_PAUSE = TC_CONFIG.BREAK_DELAY;
  const RADIUS = 4;

  const session = highlightManager.sessions.get(player.id);
  if (!session || session.isStopped) return;

  system.run(() => {
    if (!player.isValid) return;

    if (player.selectedSlotIndex !== session.startSlot) {
      return TC_StopMining(player, session);
    }

    if (session.currentIndex === undefined) {
      session.currentIndex = 0;
    }

    if (session.currentIndex >= blockList.length) {
      TC_FinishMining(player, session, initialCount);
      return;
    }

    // 🔥 Lấy vị trí bắt đầu
    const startIndex = session.currentIndex;
    const firstBlockId = blockList[startIndex];
    const centerPos = TC_IdToPos(firstBlockId);

    let partitionIndex = startIndex + 1;

    // 🔥 Partition tại chỗ (O(N))
    for (let i = partitionIndex; i < blockList.length; i++) {
      const p = TC_IdToPos(blockList[i]);
      const dx = p.x - centerPos.x;
      const dy = p.y - centerPos.y;
      const dz = p.z - centerPos.z;

      if (dx * dx + dy * dy + dz * dz <= RADIUS * RADIUS) {
        const temp = blockList[partitionIndex];
        blockList[partitionIndex] = blockList[i];
        blockList[i] = temp;
        partitionIndex++;
      }
    }

    const clusterSize = partitionIndex - startIndex;

    // 🔥 EFFECT
    const dim = player.dimension;
    const visualCenter = {
      x: centerPos.x + 0.5,
      y: centerPos.y + 0.5,
      z: centerPos.z + 0.5,
    };

    dim.spawnParticle("minecraft:huge_explosion_emitter", visualCenter);
    dim.spawnParticle("minecraft:sonic_explosion", visualCenter);

    dim.runCommand(
      `playsound random.explode @a ${visualCenter.x} ${visualCenter.y} ${visualCenter.z} 1 0.8`,
    );

    const tool = player
      .getComponent("minecraft:equippable")
      ?.getEquipment(EquipmentSlot.Mainhand);

    // 🔥 break đúng core
    for (let i = 0; i < clusterSize; i++) {
      if (session.isStandard !== true) {
        const req = TC_CheckCanHarvest(targetTypeId, tool);

        if (
          req.requiredTier > 0 &&
          (!tool || !tool.hasComponent("minecraft:durability"))
        ) {
          return TC_StopMining(player, session);
        }
      }

      TC_ExecuteSingleBreak(
        player,
        blockList,
        targetTypeId,
        magnetPos,
        settings,
      );
    }

    TC_DisplayActionBar(player, {
      type: "mining",
      current: session.currentIndex,
      max: initialCount,
    });

    if (session.currentIndex < blockList.length) {
      system.runTimeout(() => {
        const newSession = highlightManager.sessions.get(player.id);
        if (!newSession || newSession.isStopped) return;
        if (!player.isValid) return;

        if (player.selectedSlotIndex !== newSession.startSlot) {
          return TC_StopMining(player, newSession);
        }

        TC_RunChainBreak2(
          player,
          blockList,
          targetTypeId,
          magnetPos,
          initialCount,
        );
      }, CLUSTER_PAUSE);
    } else {
      TC_FinishMining(player, session, initialCount);
    }
  });
}
