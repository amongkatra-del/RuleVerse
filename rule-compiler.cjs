(function (root) {
  "use strict";

  const EFFECTS = [
    { id: "fire", target: "CASTER_ATTACK", aliases: ["fire", "flame", "burn", "burning", "ignite", "aag", "आग", "जलाओ", "जलाना"], rangeM: 0, description: "Increases the caster's outgoing attack damage." },
    { id: "speed", target: "SELF", aliases: ["speed", "fast", "faster", "quick", "quickly", "tez", "तेज", "तेज़", "गति", "sprint", "run faster", "move faster", "तेजी"], rangeM: 0, description: "Increases the caster's movement speed." },
    { id: "freeze", target: "NEAREST_MONSTER", aliases: ["freeze", "frozen", "ice", "thand", "barf", "jam", "बर्फ", "ठंड", "जमा", "रोक", "रोक दो", "stop moving"], rangeM: 9, description: "Temporarily stops the nearby monster." },
    { id: "gravity", target: "NEAREST_MONSTER", aliases: ["gravity", "pull", "attract", "gravit", "kheench", "khinch", "खींच", "गुरुत्व", "drag toward"], rangeM: 14, description: "Pulls a monster in front of the caster toward them." },
    { id: "shadow", target: "SELF", aliases: ["shadow", "invisible", "invisibility", "hide", "cloak", "gayab", "छुप", "अदृश्य", "गायब"], rangeM: 0, description: "Makes the caster harder for nearby monsters to detect." },
    { id: "shield", target: "SELF", aliases: ["shield", "protect", "protection", "barrier", "suraksha", "raksha", "ढाल", "रक्षा", "बचाव", "kavach", "कवच"], rangeM: 0, description: "Blocks incoming monster and player damage for the effect duration." },
    { id: "heal", target: "SELF", aliases: ["heal", "healing", "restore health", "recover", "medical", "ilaj", "ilaaj", "changa", "स्वास्थ्य", "उपचार", "ठीक कर", "इलाज", "चंगा"], rangeM: 0, instant: true, description: "Restores up to 35 health immediately." }
  ];
  const UNSUPPORTED_TARGETS = [
    "other player", "other players", "all players", "everyone", "teammates",
    "dusre player", "dusre players", "sabhi player", "sab players",
    "दूसरे खिलाड़ी", "सभी खिलाड़ी", "सब खिलाड़ी", "players", "objects", "items",
    "वस्तु", "चीजों", "building", "buildings", "इमारत", "पूरी दुनिया", "world"
  ];
  const CONDITIONAL_WORDS = [
    /\bwhen\b/i, /\bwhenever\b/i, /\bif\b/i, /\bon hit\b/i,
    /\bon damage\b/i, /\bwhen hit\b/i, /\bjab\b/i, /\bjab bhi\b/i,
    /\bagar\b/i, /\bjaise hi\b/i, /जब भी/, /जब/, /अगर/
  ];
  const ACTIVE_DURATION_MS = 8000;

  function normalize(value) {
    return String(value || "")
      .normalize("NFC")
      .toLowerCase()
      .replace(/[.,!?;:()[\]{}]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function includesAny(text, terms) {
    return terms.some(term => {
      if (/^[\x00-\x7F]+$/.test(term)) {
        const phrase = term.replace(/\s+/g, "\\s+");
        return new RegExp("(^|[^a-z0-9])" + phrase + "($|[^a-z0-9])", "i").test(text);
      }
      return text.includes(term);
    });
  }

  function compile(raw) {
    const text = normalize(raw);
    if (!text) return { ok: false, code: "EMPTY", error: "Write a rule first." };
    if (text.length > 160) return { ok: false, code: "TOO_LONG", error: "Rule text is too long (maximum 160 characters)." };

    const matches = EFFECTS.filter(item => includesAny(text, item.aliases));
    if (matches.length === 0) {
      return { ok: false, code: "UNSUPPORTED_EFFECT", error: "That power is not supported yet. Try fire, speed, freeze, gravity, shadow, shield or heal." };
    }
    if (matches.length > 1) {
      return { ok: false, code: "AMBIGUOUS_EFFECT", error: "This rule contains more than one power. Create one rule for one effect." };
    }
    if (UNSUPPORTED_TARGETS.some(term => text.includes(term))) {
      return { ok: false, code: "UNSUPPORTED_TARGET", error: "This prototype can target only yourself, your attacks, or the nearest monster—not other players, items or the whole world." };
    }
    if (CONDITIONAL_WORDS.some(pattern => pattern.test(text))) {
      return { ok: false, code: "UNSUPPORTED_TRIGGER", error: "Automatic conditions are not active yet. Use a manual rule such as 'freeze the monster'." };
    }

    const effect = matches[0];
    const secondsMatch = text.match(/(\d{1,3})\s*(?:seconds?|secs?|sec|सेकंड|सेकण्ड)(?:\s|$)/i) || text.match(/(\d{1,3})\s*s(?:\s|$)/i);
    if (effect.instant && secondsMatch) {
      return { ok: false, code: "INSTANT_EFFECT", error: "Heal happens immediately and does not support a duration." };
    }
    const requestedSeconds = secondsMatch ? Math.max(1, Number(secondsMatch[1])) : 8;
    const durationMs = effect.instant ? 1000 : Math.min(8, requestedSeconds) * 1000;
    const rangeMatch = text.match(/(\d{1,2})\s*(?:metres?|meters?|m|मीटर)(?:\s|$)/i);
    const requestedRange = rangeMatch ? Math.max(1, Number(rangeMatch[1])) : effect.rangeM;
    const rangeM = effect.rangeM ? Math.min(effect.rangeM, requestedRange) : 0;

    const selfWords = ["me", "myself", "my", "mujhe", "mera", "meri", "khud", "अपने", "मुझे", "मुझको", "मेरा", "मेरी", "खुद", "स्वयं"];
    const monsterWords = ["monster", "enemy", "creature", "demon", "stalker", "dushman", "rakshas", "राक्षस", "दानव", "दुश्मन", "शत्रु"];
    if (includesAny(text, selfWords) && effect.target === "NEAREST_MONSTER") {
      return { ok: false, code: "TARGET_MISMATCH", error: "Freeze and Gravity currently affect the nearest monster, not the player." };
    }
    if (includesAny(text, monsterWords) && effect.target !== "NEAREST_MONSTER" && effect.id !== "fire") {
      return { ok: false, code: "TARGET_MISMATCH", error: "That power currently affects the player or their attacks, not the monster directly." };
    }

    const spec = Object.freeze({
      schemaVersion: 1,
      effect: effect.id,
      target: effect.target,
      trigger: "MANUAL",
      durationMs,
      rangeM,
      instant: !!effect.instant,
      description: effect.description,
      requiresServerValidation: true
    });
    return {
      ok: true,
      spec,
      summary: effect.description + " Target: " + effect.target.replace(/_/g, " ") +
        (effect.instant ? ". Resolves immediately." : ". Duration: " + (durationMs / 1000) + " seconds.") +
        (rangeM ? " Range: up to " + rangeM + " metres." : "")
    };
  }

  root.NIYAMRuleCompiler = Object.freeze({ compile, effects: EFFECTS, activeDurationMs: ACTIVE_DURATION_MS });
  if (typeof module !== "undefined" && module.exports) module.exports = root.NIYAMRuleCompiler;
})(typeof window !== "undefined" ? window : globalThis);
