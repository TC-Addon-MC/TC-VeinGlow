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

export function TC_SpawnLaser(player, targetPos) {
  if (!player || !player.isValid) return;

  const dim = player.dimension;

  const head = player.getHeadLocation();
  const dir = player.getViewDirection();

  const right = {
    x: -dir.z,
    y: 0,
    z: dir.x,
  };

  const startPos = {
    x: head.x + right.x * 0.35,
    y: head.y - 0.25,
    z: head.z + right.z * 0.35,
  };

  const endPos = {
    x: targetPos.x + 0.5,
    y: targetPos.y + 0.5,
    z: targetPos.z + 0.5,
  };

  const dx = endPos.x - startPos.x;
  const dy = endPos.y - startPos.y;
  const dz = endPos.z - startPos.z;

  const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);
  const steps = Math.min(50, Math.max(1, Math.floor(distance * 3)));

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;

    dim.spawnParticle("minecraft:endrod", {
      x: startPos.x + dx * t,
      y: startPos.y + dy * t,
      z: startPos.z + dz * t,
    });
  }

  dim.spawnParticle("minecraft:sonic_explosion", endPos);
}

export function TC_ProcessMiningStepLazer(
  player,
  blockList,
  targetTypeId,
  magnetPos,
  initialCount,
  settings,
) {
  const LAZER_PAUSE = TC_CONFIG.BREAK_DELAY;
  const RADIUS = 1.5;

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

    const startIndex = session.currentIndex;

    const firstBlockId = blockList[startIndex];
    const centerPos = TC_IdToPos(firstBlockId);

    let partitionIndex = startIndex + 1;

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

    TC_SpawnLaser(player, centerPos);

    player.dimension.runCommand(
      `playsound random.orb @a ${centerPos.x} ${centerPos.y} ${centerPos.z} 0.6 2`,
    );

    const tool = player
      .getComponent("minecraft:equippable")
      ?.getEquipment(EquipmentSlot.Mainhand);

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
      }, LAZER_PAUSE);
    } else {
      TC_FinishMining(player, session, initialCount);
    }
  });
}
