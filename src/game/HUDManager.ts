import { RadarBlip, WEAPON_CONFIGS, WEAPON_ORDER, WeaponId, WeaponRuntimeState } from './types';

export class HUDManager {
  private hudEl = document.getElementById('hud')!;
  private damageOverlay = document.getElementById('damage-overlay')!;
  private lowHpOverlay = document.getElementById('low-hp-overlay')!;

  private hpFill = document.getElementById('hp-fill')!;
  private hpVal = document.getElementById('hp-val')!;
  private armorFill = document.getElementById('armor-fill')!;
  private armorVal = document.getElementById('armor-val')!;
  private staminaFill = document.getElementById('stamina-fill')!;
  private flashlightInd = document.getElementById('flashlight-ind')!;

  private waveNum = document.getElementById('wave-num')!;
  private hordeLabel = document.getElementById('horde-label')!;
  private zombiesLeft = document.getElementById('zombies-left')!;
  private scoreVal = document.getElementById('score-val')!;
  private zoneLabel = document.getElementById('zone-label')!;

  private ammoMag = document.getElementById('ammo-mag')!;
  private ammoRes = document.getElementById('ammo-res')!;
  private weaponName = document.getElementById('weapon-name')!;
  private slotEls = Array.from(document.querySelectorAll<HTMLElement>('.w-slot'));

  private crosshair = document.getElementById('crosshair')!;
  private chTop = document.querySelector<HTMLElement>('.ch-top')!;
  private chBottom = document.querySelector<HTMLElement>('.ch-bottom')!;
  private chLeft = document.querySelector<HTMLElement>('.ch-left')!;
  private chRight = document.querySelector<HTMLElement>('.ch-right')!;

  private hitmarker = document.getElementById('hitmarker')!;
  private headshotPop = document.getElementById('headshot-pop')!;
  private reloadWrap = document.getElementById('reload-bar-wrap')!;
  private reloadFill = document.getElementById('reload-fill')!;

  private banner = document.getElementById('banner')!;
  private bannerTitle = document.getElementById('banner-title')!;
  private bannerSub = document.getElementById('banner-sub')!;
  private pickupToast = document.getElementById('pickup-toast')!;
  private killfeed = document.getElementById('killfeed')!;

  private minimap = document.getElementById('minimap') as HTMLCanvasElement;
  private mapCtx = this.minimap.getContext('2d')!;

  private hitTimer = 0;
  private damageFlash = 0;
  private bannerTimer = 0;
  private toastTimer = 0;

  public setVisible(visible: boolean): void {
    this.hudEl.classList.toggle('hidden', !visible);
  }

  public updateVitals(hp: number, maxHp: number, armor: number, maxArmor: number, stamina: number, flashlightOn: boolean): void {
    const hpPct = Math.max(0, Math.min(100, (hp / maxHp) * 100));
    const arPct = Math.max(0, Math.min(100, (armor / maxArmor) * 100));

    this.hpFill.style.width = `${hpPct}%`;
    this.hpVal.textContent = String(Math.ceil(hp));
    this.armorFill.style.width = `${arPct}%`;
    this.armorVal.textContent = String(Math.ceil(armor));
    this.staminaFill.style.width = `${Math.max(0, Math.min(100, stamina))}%`;
    this.flashlightInd.classList.toggle('on', flashlightOn);

    this.lowHpOverlay.style.opacity = hp > 0 && hp <= 30 ? '0.85' : '0';
  }

  public updateWeapon(
    currentId: WeaponId,
    states: Record<WeaponId, WeaponRuntimeState>,
    isReloading: boolean,
    reloadProgress: number,
    isAds: boolean
  ): void {
    const cfg = WEAPON_CONFIGS[currentId];
    const st = states[currentId];

    this.ammoMag.textContent = String(st.mag);
    this.ammoMag.classList.toggle('low', st.mag <= Math.ceil(cfg.magSize * 0.25));
    this.ammoRes.textContent = String(st.reserve);
    this.weaponName.textContent = cfg.name;

    this.slotEls.forEach((el, idx) => {
      const id = WEAPON_ORDER[idx];
      el.classList.toggle('active', id === currentId);
      el.classList.toggle('locked', !states[id].unlocked);
    });

    this.reloadWrap.classList.toggle('hidden', !isReloading);
    if (isReloading) {
      this.reloadFill.style.width = `${Math.round(reloadProgress * 100)}%`;
    }

    this.crosshair.style.opacity = isAds ? '0.28' : '0.95';
  }

  public updateCrosshairSpread(spreadPx: number): void {
    const s = Math.round(spreadPx);
    this.chTop.style.transform = `translateY(${-s}px)`;
    this.chBottom.style.transform = `translateY(${s}px)`;
    this.chLeft.style.transform = `translateX(${-s}px)`;
    this.chRight.style.transform = `translateX(${s}px)`;
  }

  public updateWaveStatus(wave: number, label: string, countText: string, score: number, zoneName: string): void {
    this.waveNum.textContent = String(wave);
    this.hordeLabel.textContent = label;
    this.zombiesLeft.textContent = countText;
    this.scoreVal.textContent = String(score);
    this.zoneLabel.textContent = zoneName;
  }

  public showHitmarker(headshot: boolean): void {
    this.hitTimer = 0.14;
    this.hitmarker.classList.remove('hidden');
    this.hitmarker.classList.toggle('headshot', headshot);
    if (headshot) {
      this.headshotPop.classList.remove('hidden');
    }
  }

  public flashDamage(): void {
    this.damageFlash = 0.55;
    this.damageOverlay.style.opacity = '1';
  }

  public showBanner(title: string, sub: string, duration = 3.2): void {
    this.bannerTitle.textContent = title;
    this.bannerSub.textContent = sub;
    this.banner.classList.remove('hidden');
    this.bannerTimer = duration;
  }

  public showPickupToast(text: string): void {
    this.pickupToast.textContent = text;
    this.pickupToast.classList.remove('hidden');
    this.toastTimer = 2.4;
  }

  public pushKillfeed(text: string, headshot: boolean): void {
    const div = document.createElement('div');
    div.className = `kf-item${headshot ? ' hs' : ''}`;
    div.textContent = text;
    this.killfeed.prepend(div);
    while (this.killfeed.children.length > 5) {
      this.killfeed.removeChild(this.killfeed.lastChild!);
    }
    window.setTimeout(() => {
      if (div.parentElement === this.killfeed) {
        this.killfeed.removeChild(div);
      }
    }, 4200);
  }

  public clearKillfeed(): void {
    this.killfeed.innerHTML = '';
  }

  public updateTimers(dt: number): void {
    if (this.hitTimer > 0) {
      this.hitTimer -= dt;
      if (this.hitTimer <= 0) {
        this.hitmarker.classList.add('hidden');
        this.headshotPop.classList.add('hidden');
      }
    }

    if (this.damageFlash > 0) {
      this.damageFlash -= dt;
      this.damageOverlay.style.opacity = String(Math.max(0, this.damageFlash / 0.55));
    }

    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) {
        this.banner.classList.add('hidden');
      }
    }

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) {
        this.pickupToast.classList.add('hidden');
      }
    }
  }

  public renderMinimap(
    playerX: number,
    playerZ: number,
    playerYaw: number,
    zombieBlips: RadarBlip[],
    pickupBlips: RadarBlip[]
  ): void {
    const ctx = this.mapCtx;
    const w = this.minimap.width;
    const h = this.minimap.height;
    const cx = w / 2;
    const cy = h / 2;
    const radarRange = 64;
    const scale = (cx - 10) / radarRange;

    ctx.clearRect(0, 0, w, h);

    // Radar rings
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
    ctx.lineWidth = 1;
    for (const r of [24, 48, 72]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Cross lines
    ctx.beginPath();
    ctx.moveTo(cx, 6);
    ctx.lineTo(cx, h - 6);
    ctx.moveTo(6, cy);
    ctx.lineTo(w - 6, cy);
    ctx.stroke();

    // Player FOV cone (pointing up in radar-local space)
    ctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, cx - 6, -Math.PI / 2 - 0.52, -Math.PI / 2 + 0.52);
    ctx.closePath();
    ctx.fill();

    const cos = Math.cos(playerYaw);
    const sin = Math.sin(playerYaw);

    const drawBlips = (blips: RadarBlip[]) => {
      for (const b of blips) {
        const dx = b.x - playerX;
        const dz = b.z - playerZ;
        // Rotate world delta into player-forward-up radar coordinates
        const rx = dx * cos - dz * sin;
        const rz = dx * sin + dz * cos;
        let px = cx + rx * scale;
        let py = cy + rz * scale;

        const distFromCenter = Math.hypot(px - cx, py - cy);
        const maxR = cx - 8;
        if (distFromCenter > maxR) {
          px = cx + ((px - cx) / distFromCenter) * maxR;
          py = cy + ((py - cy) / distFromCenter) * maxR;
        }

        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.arc(px, py, b.size, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    drawBlips(pickupBlips);
    drawBlips(zombieBlips);

    // Player center triangle
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 6);
    ctx.lineTo(cx - 4.5, cy + 5);
    ctx.lineTo(cx + 4.5, cy + 5);
    ctx.closePath();
    ctx.fill();
  }
}
