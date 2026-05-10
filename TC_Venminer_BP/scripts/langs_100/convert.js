import fs from "fs";
import path from "path";

const folderPath = "./";

// 🔥 Danh sách ngôn ngữ (chuẩn)

const languages = {
  de_DE: {
    ui___welcome_step4_title: "Mining-Fortschritt",
    ui___welcome_step4_desc: "Wie möchtest du die Mining-Funktionen erleben?",
    ui___btn_mode_progressive: "Schrittweise Freischaltung\n§8(Durch Mining verdienen)",
    ui___btn_mode_all: "Alles freigeschaltet\n§8(Klassischer Sandbox)",
    ui___first_page: "Erste Seite",
    ui___prev_page: "Vorherige Seite",
    ui___next_page: "Nächste Seite",
    ui___last_page: "Letzte Seite",
    mining___req_unlocked: "§e[Benötigt: {req} Blöcke] §a(Freigeschaltet)\n§7{desc}",
    mining___req_locked: "§c[Benötigt: {req} Blöcke] §8(Aktuell: {total})\n§8{desc}",
    msg___unlock_new: "§l§6[VEINGLOW] §r§aDu hast §e{blocks}§a Blöcke abgebaut! Modus freigeschaltet: §d{mode}§a!",
  },

  en_US: {
    ui___welcome_step4_title: "Mining Progression",
    ui___welcome_step4_desc: "How do you want to experience the mining features?",
    ui___btn_mode_progressive: "Progressive Unlock\n§8(Earn by mining)",
    ui___btn_mode_all: "All Unlocked\n§8(Classic sandbox)",
    ui___first_page: "First Page",
    ui___prev_page: "Previous Page",
    ui___next_page: "Next Page",
    ui___last_page: "Last Page",
    mining___req_unlocked: "§e[Required: {req} blocks] §a(Unlocked)\n§7{desc}",
    mining___req_locked: "§c[Required: {req} blocks] §8(Current: {total})\n§8{desc}",
    msg___unlock_new: "§l§6[VEINGLOW] §r§aYou have mined §e{blocks}§a blocks! Unlocked mode: §d{mode}§a!",
  },

  es_MX: {
    ui___welcome_step4_title: "Progresión de Minería",
    ui___welcome_step4_desc: "¿Cómo quieres experimentar la minería?",
    ui___btn_mode_progressive: "Desbloqueo progresivo\n§8(Gana minando)",
    ui___btn_mode_all: "Todo desbloqueado\n§8(Sandbox clásico)",
    ui___first_page: "Primera página",
    ui___prev_page: "Página anterior",
    ui___next_page: "Página siguiente",
    ui___last_page: "Última página",
    mining___req_unlocked: "§e[Requiere: {req} bloques] §a(Desbloqueado)\n§7{desc}",
    mining___req_locked: "§c[Requiere: {req} bloques] §8(Actual: {total})\n§8{desc}",
    msg___unlock_new: "§l§6[VEINGLOW] §r§a¡Has minado §e{blocks}§a bloques! Modo desbloqueado: §d{mode}§a!",
  },

  fr_FR: {
    ui___welcome_step4_title: "Progression Minière",
    ui___welcome_step4_desc: "Comment voulez-vous expérimenter la minage ?",
    ui___btn_mode_progressive: "Déblocage progressif\n§8(Gagner en minant)",
    ui___btn_mode_all: "Tout débloqué\n§8(Sandbox classique)",
    ui___first_page: "Première page",
    ui___prev_page: "Page précédente",
    ui___next_page: "Page suivante",
    ui___last_page: "Dernière page",
    mining___req_unlocked: "§e[Requis : {req} blocs] §a(Débloqué)\n§7{desc}",
    mining___req_locked: "§c[Requis : {req} blocs] §8(Actuel : {total})\n§8{desc}",
    msg___unlock_new: "§l§6[VEINGLOW] §r§aVous avez miné §e{blocks}§a blocs ! Mode débloqué : §d{mode}§a !",
  },

  id_ID: {
    ui___welcome_step4_title: "Progres Penambangan",
    ui___welcome_step4_desc: "Bagaimana kamu ingin menikmati fitur mining?",
    ui___btn_mode_progressive: "Buka bertahap\n§8(Dapat dari mining)",
    ui___btn_mode_all: "Semua terbuka\n§8(Sandbox klasik)",
    ui___first_page: "Halaman pertama",
    ui___prev_page: "Halaman sebelumnya",
    ui___next_page: "Halaman berikutnya",
    ui___last_page: "Halaman terakhir",
    mining___req_unlocked: "§e[Dibutuhkan: {req} blok] §a(Terbuka)\n§7{desc}",
    mining___req_locked: "§c[Dibutuhkan: {req} blok] §8(Sekarang: {total})\n§8{desc}",
    msg___unlock_new: "§l§6[VEINGLOW] §r§aKamu telah menambang §e{blocks}§a blok! Mode terbuka: §d{mode}§a!",
  },

  it_IT: {
    ui___welcome_step4_title: "Progressione Mineraria",
    ui___welcome_step4_desc: "Come vuoi vivere il mining?",
    ui___btn_mode_progressive: "Sblocco progressivo\n§8(Ottieni minando)",
    ui___btn_mode_all: "Tutto sbloccato\n§8(Sandbox classica)",
    ui___first_page: "Prima pagina",
    ui___prev_page: "Pagina precedente",
    ui___next_page: "Pagina successiva",
    ui___last_page: "Ultima pagina",
    mining___req_unlocked: "§e[Richiede: {req} blocchi] §a(Sbloccato)\n§7{desc}",
    mining___req_locked: "§c[Richiede: {req} blocchi] §8(Attuale: {total})\n§8{desc}",
    msg___unlock_new: "§l§6[VEINGLOW] §r§aHai minato §e{blocks}§a blocchi! Modalità sbloccata: §d{mode}§a!",
  },

  ja_JP: {
    ui___welcome_step4_title: "採掘の進行",
    ui___welcome_step4_desc: "採掘機能をどのように体験しますか？",
    ui___btn_mode_progressive: "段階的アンロック\n§8(採掘で獲得)",
    ui___btn_mode_all: "すべてアンロック\n§8(クラシックサンドボックス)",
    ui___first_page: "最初のページ",
    ui___prev_page: "前のページ",
    ui___next_page: "次のページ",
    ui___last_page: "最後のページ",
    mining___req_unlocked: "§e[必要: {req} ブロック] §a(アンロック済み)\n§7{desc}",
    mining___req_locked: "§c[必要: {req} ブロック] §8(現在: {total})\n§8{desc}",
    msg___unlock_new: "§l§6[VEINGLOW] §r§a{blocks} ブロック採掘しました！モード解除: §d{mode}§a！",
  },

  ko_KR: {
    ui___welcome_step4_title: "채굴 진행",
    ui___welcome_step4_desc: "채굴 기능을 어떻게 경험하시겠습니까?",
    ui___btn_mode_progressive: "단계적 해금\n§8(채굴로 획득)",
    ui___btn_mode_all: "모두 해금\n§8(클래식 샌드박스)",
    ui___first_page: "첫 페이지",
    ui___prev_page: "이전 페이지",
    ui___next_page: "다음 페이지",
    ui___last_page: "마지막 페이지",
    mining___req_unlocked: "§e[필요: {req} 블록] §a(해금됨)\n§7{desc}",
    mining___req_locked: "§c[필요: {req} 블록] §8(현재: {total})\n§8{desc}",
    msg___unlock_new: "§l§6[VEINGLOW] §r§a{blocks} 블록 채굴! 모드 해금: §d{mode}§a!",
  },

  pl_PL: {
    ui___welcome_step4_title: "Postęp kopania",
    ui___welcome_step4_desc: "Jak chcesz doświadczyć kopania?",
    ui___btn_mode_progressive: "Stopniowe odblokowanie\n§8(Zarabiaj kopiąc)",
    ui___btn_mode_all: "Wszystko odblokowane\n§8(Klasyczny sandbox)",
    ui___first_page: "Pierwsza strona",
    ui___prev_page: "Poprzednia strona",
    ui___next_page: "Następna strona",
    ui___last_page: "Ostatnia strona",
    mining___req_unlocked: "§e[Wymagane: {req} bloków] §a(Odblokowane)\n§7{desc}",
    mining___req_locked: "§c[Wymagane: {req} bloków] §8(Aktualnie: {total})\n§8{desc}",
    msg___unlock_new: "§l§6[VEINGLOW] §r§aWydobyto §e{blocks}§a bloków! Odblokowano tryb: §d{mode}§a!",
  },

  pt_BR: {
    ui___welcome_step4_title: "Progressão de Mineração",
    ui___welcome_step4_desc: "Como você quer experimentar a mineração?",
    ui___btn_mode_progressive: "Desbloqueio progressivo\n§8(Ganhe minerando)",
    ui___btn_mode_all: "Tudo desbloqueado\n§8(Sandbox clássico)",
    ui___first_page: "Primeira página",
    ui___prev_page: "Página anterior",
    ui___next_page: "Próxima página",
    ui___last_page: "Última página",
    mining___req_unlocked: "§e[Requer: {req} blocos] §a(Desbloqueado)\n§7{desc}",
    mining___req_locked: "§c[Requer: {req} blocos] §8(Atual: {total})\n§8{desc}",
    msg___unlock_new: "§l§6[VEINGLOW] §r§aVocê minerou §e{blocks}§a blocos! Modo desbloqueado: §d{mode}§a!",
  },

  ru_RU: {
    ui___welcome_step4_title: "Прогресс добычи",
    ui___welcome_step4_desc: "Как вы хотите играть с добычей?",
    ui___btn_mode_progressive: "Постепенная разблокировка\n§8(Зарабатывай добычей)",
    ui___btn_mode_all: "Всё открыто\n§8(Классическая песочница)",
    ui___first_page: "Первая страница",
    ui___prev_page: "Предыдущая страница",
    ui___next_page: "Следующая страница",
    ui___last_page: "Последняя страница",
    mining___req_unlocked: "§e[Требуется: {req} блоков] §a(Открыто)\n§7{desc}",
    mining___req_locked: "§c[Требуется: {req} блоков] §8(Сейчас: {total})\n§8{desc}",
    msg___unlock_new: "§l§6[VEINGLOW] §r§aВы добыли §e{blocks}§a блоков! Открыт режим: §d{mode}§a!",
  },

  th_TH: {
    ui___welcome_step4_title: "ความคืบหน้าการขุด",
    ui___welcome_step4_desc: "คุณต้องการเล่นระบบขุดแบบไหน?",
    ui___btn_mode_progressive: "ปลดล็อกทีละขั้น\n§8(ได้จากการขุด)",
    ui___btn_mode_all: "ปลดล็อกทั้งหมด\n§8(แซนด์บ็อกซ์คลาสสิก)",
    ui___first_page: "หน้าแรก",
    ui___prev_page: "หน้าก่อน",
    ui___next_page: "หน้าถัดไป",
    ui___last_page: "หน้าสุดท้าย",
    mining___req_unlocked: "§e[ต้องการ: {req} บล็อก] §a(ปลดล็อกแล้ว)\n§7{desc}",
    mining___req_locked: "§c[ต้องการ: {req} บล็อก] §8(ปัจจุบัน: {total})\n§8{desc}",
    msg___unlock_new: "§l§6[VEINGLOW] §r§aคุณขุดไปแล้ว §e{blocks}§a บล็อก! ปลดล็อกโหมด: §d{mode}§a!",
  },

  tr_TR: {
    ui___welcome_step4_title: "Madencilik İlerlemesi",
    ui___welcome_step4_desc: "Madenciliği nasıl deneyimlemek istiyorsun?",
    ui___btn_mode_progressive: "Kademeli açılma\n§8(Kazarak kazan)",
    ui___btn_mode_all: "Hepsi açık\n§8(Klasik sandbox)",
    ui___first_page: "İlk sayfa",
    ui___prev_page: "Önceki sayfa",
    ui___next_page: "Sonraki sayfa",
    ui___last_page: "Son sayfa",
    mining___req_unlocked: "§e[Gerekli: {req} blok] §a(Açıldı)\n§7{desc}",
    mining___req_locked: "§c[Gerekli: {req} blok] §8(Şu an: {total})\n§8{desc}",
    msg___unlock_new: "§l§6[VEINGLOW] §r§a§e{blocks}§a blok kazdın! Açılan mod: §d{mode}§a!",
  },

  vi_VN: {
    ui___welcome_step4_title: "Tiến trình đào",
    ui___welcome_step4_desc: "Bạn muốn trải nghiệm hệ thống đào như thế nào?",
    ui___btn_mode_progressive: "Mở khóa dần\n§8(Nhận khi đào)",
    ui___btn_mode_all: "Mở khóa tất cả\n§8(Sandbox cổ điển)",
    ui___first_page: "Trang đầu",
    ui___prev_page: "Trang trước",
    ui___next_page: "Trang sau",
    ui___last_page: "Trang cuối",
    mining___req_unlocked: "§e[Yêu cầu: {req} khối] §a(Đã mở)\n§7{desc}",
    mining___req_locked: "§c[Yêu cầu: {req} khối] §8(Hiện tại: {total})\n§8{desc}",
    msg___unlock_new: "§l§6[VEINGLOW] §r§aBạn đã đào §e{blocks}§a khối! Mở khóa chế độ: §d{mode}§a!",
  },

  zh_CN: {
    ui___welcome_step4_title: "挖矿进度",
    ui___welcome_step4_desc: "你想如何体验挖矿系统？",
    ui___btn_mode_progressive: "逐步解锁\n§8(通过挖矿获得)",
    ui___btn_mode_all: "全部解锁\n§8(经典沙盒)",
    ui___first_page: "第一页",
    ui___prev_page: "上一页",
    ui___next_page: "下一页",
    ui___last_page: "最后一页",
    mining___req_unlocked: "§e[需要: {req} 方块] §a(已解锁)\n§7{desc}",
    mining___req_locked: "§c[需要: {req} 方块] §8(当前: {total})\n§8{desc}",
    msg___unlock_new: "§l§6[VEINGLOW] §r§a你已挖掘 §e{blocks}§a 方块！解锁模式：§d{mode}§a！",
  },
};
const requiredKeys = languages.en_US;

// 🔥 check key tồn tại trong file (text level)
function hasKey(content, key) {
  const regex = new RegExp(`\\b${key}\\s*:`);
  return regex.test(content);
}

// 🔥 chèn key vào trước dấu }
function insertBeforeClosingBrace(content, newLines) {
  const lastBraceIndex = content.lastIndexOf("}");
  if (lastBraceIndex === -1) return content;

  return (
    content.slice(0, lastBraceIndex) +
    newLines +
    "\n" +
    content.slice(lastBraceIndex)
  );
}

// 🔥 main
Object.entries(languages).forEach(([langCode, langData]) => {
  // ❌ bỏ file rỗng
  if (!langData || Object.keys(langData).length === 0) {
    console.log(`⏭️ Skip ${langCode}`);
    return;
  }

  const filePath = path.join(folderPath, `${langCode}.js`);

  if (!fs.existsSync(filePath)) {
    console.log(`❌ Không có ${langCode}.js`);
    return;
  }

  let content = fs.readFileSync(filePath, "utf8");

  let addedLines = "";

  Object.keys(requiredKeys).forEach((key) => {
    if (!hasKey(content, key)) {
      const value = langData[key] || "";
      addedLines += `  ${key}: ${JSON.stringify(value)},\n`;
      console.log(`[${langCode}] ➕ ${key}`);
    }
  });

  if (addedLines) {
    const newContent = insertBeforeClosingBrace(content, addedLines);
    fs.writeFileSync(filePath, newContent, "utf8");
    console.log(`✅ Đã chèn vào ${langCode}.js (giữ nguyên dữ liệu cũ)`);
  } else {
    console.log(`✔️ ${langCode} đủ key`);
  }
});
