import { describe, expect, it } from 'vitest';
import {
  CAPABLE_PARTS,
  SECTION_ORDER,
  isCapablePart,
  partCapabilities,
  setChoice,
  setPlacement,
  setRange,
  setText,
  setTint,
  type TintSetting,
} from './capabilities';
import { defaultConfig } from './defaults';
import { chapterRingColor } from './dial';

describe('capacités des pièces', () => {
  it('reconnaît les pièces décrites et elles seules', () => {
    for (const part of CAPABLE_PARTS) expect(isCapablePart(part)).toBe(true);
    expect(isCapablePart('strap')).toBe(false);
  });

  it('range toujours les zones dans l’ordre canonique des sections', () => {
    for (const part of CAPABLE_PARTS) {
      const ranks = partCapabilities(part, defaultConfig()).settings.map((setting) =>
        SECTION_ORDER.indexOf(setting.section),
      );
      expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
    }
  });
});

describe('piste des minutes', () => {
  it('suit par défaut l’encre du cadran, sans accent', () => {
    const config = defaultConfig();
    const [ink, accent] = partCapabilities('chapterRing', config).settings as TintSetting[];
    expect(ink).toMatchObject({ id: 'ink', value: 'dialInk', sources: ['dialInk'] });
    expect(ink!.resolved).toBe(chapterRingColor(config.dial));
    expect(accent).toMatchObject({
      id: 'accent',
      value: 'ink',
      resolved: ink!.resolved,
      placement: { value: 'none' },
    });
  });

  it('passe l’encre en teinte libre puis la refait suivre le cadran', () => {
    const custom = setTint('chapterRing', defaultConfig(), 'ink', '#c92750');
    expect(custom.dial.chapterRingColor).toBe('#C92750');
    expect(partCapabilities('chapterRing', custom).settings[0]!.value).toBe('#C92750');
    const back = setTint('chapterRing', custom, 'ink', 'dialInk');
    expect(back.dial.chapterRingColor).toBe('match');
  });

  it('l’accent suit l’encre tant qu’il n’a pas de teinte, et ne laisse rien dans le lien', () => {
    let config = setTint('chapterRing', defaultConfig(), 'ink', '#112233');
    config = setPlacement('chapterRing', config, 'accent', 'quarters');
    expect(partCapabilities('chapterRing', config).settings[1]).toMatchObject({
      value: 'ink',
      resolved: '#112233',
      placement: { value: 'quarters' },
    });
    config = setTint('chapterRing', config, 'accent', '#ff0000');
    expect(config.details?.chapterRing).toEqual({ accentAt: 'quarters', accent: '#FF0000' });
    config = setTint('chapterRing', config, 'accent', 'ink');
    expect(config.details?.chapterRing).toEqual({ accentAt: 'quarters' });
  });

  it('ne touche ni au reste de la piste ni à l’original', () => {
    const config = defaultConfig();
    config.details = { chapterRing: { position: 0.4, minor: { span: 0.2 } } };
    const next = setPlacement('chapterRing', config, 'accent', 'zero');
    expect(next.details?.chapterRing).toEqual({
      position: 0.4,
      minor: { span: 0.2 },
      accentAt: 'zero',
    });
    expect(config.details.chapterRing).toEqual({ position: 0.4, minor: { span: 0.2 } });
  });
});

const ids = (part: Parameters<typeof partCapabilities>[0], config = defaultConfig()) =>
  partCapabilities(part, config).settings.map((setting) => setting.id);

describe('cadran', () => {
  it('propose matière, teinte, fumé, texture et brillance, dans cet ordre', () => {
    expect(ids('dial')).toEqual([
      'material',
      'color',
      'fume',
      'texture',
      'gloss',
      'brand',
      'line2',
    ]);
  });

  it('change de texture en gardant la teinte et la brillance', () => {
    let config = setChoice('dial', defaultConfig(), 'gloss', 'satin');
    config = setChoice('dial', config, 'texture', 'guilloche');
    expect(config.dial).toMatchObject({ texture: 'guilloche', gloss: 'satin', color: '#111317' });
    const texture = partCapabilities('dial', config).settings.find((s) => s.kind === 'texture');
    expect(texture?.kind === 'texture' && texture.ranges.map((range) => range.id)).toEqual([
      'size',
      'depth',
    ]);
  });

  it('une matière à teinte propre ne propose que la matière, et garde la couleur saisie', () => {
    const config = setChoice(
      'dial',
      setTint('dial', defaultConfig(), 'color', '#19476b'),
      'material',
      'oil',
    );
    expect(ids('dial', config)).toEqual(['material', 'color', 'brand', 'line2']);
    expect(partCapabilities('dial', config).settings[1]).toMatchObject({ fixed: true });
    expect(setChoice('dial', config, 'material', 'metal').dial.color).toBe('#19476B');
  });

  it('le fumé fait apparaître le bord, automatique puis choisi', () => {
    let config = setRange('dial', defaultConfig(), 'fume', 0.6);
    expect(ids('dial', config)).toEqual([
      'material',
      'color',
      'fume',
      'edge',
      'texture',
      'gloss',
      'brand',
      'line2',
    ]);
    config = setTint('dial', config, 'edge', '#330000');
    expect(config.details?.dial).toEqual({ fume: 0.6, edgeColor: '#330000' });
  });
});

describe('zones du cadran', () => {
  it('les sous-cadrans suivent le cadran jusqu’à ce qu’on les personnalise', () => {
    const config = defaultConfig();
    expect(ids('subdials', config)).toEqual(['link', 'color', 'fume']);
    const custom = setChoice('subdials', config, 'link', 'custom');
    expect(custom.details?.subdials).toEqual({
      material: 'metal',
      texture: 'plain',
      gloss: 'matte',
    });
    expect(ids('subdials', custom)).toEqual([
      'link',
      'material',
      'color',
      'fume',
      'texture',
      'gloss',
    ]);
    const azure = setChoice('subdials', custom, 'texture', 'azure');
    expect(azure.details?.subdials?.texture).toBe('azure');
    expect(setChoice('subdials', azure, 'link', 'original').details?.subdials).toEqual({});
  });

  it('l’anneau est ton sur ton tant qu’il n’a pas de teinte', () => {
    const color = partCapabilities('ring', defaultConfig()).settings.find((s) => s.id === 'color');
    expect(color).toMatchObject({ value: 'toneOnTone', sources: ['toneOnTone'] });
    const tinted = setTint('ring', defaultConfig(), 'color', '#abcdef');
    expect(tinted.details?.ring).toMatchObject({ color: '#ABCDEF' });
  });
});

describe('aiguilles', () => {
  it('proposent la matière puis la teinte du métal, ou la couleur de la laque', () => {
    expect(ids('hands')).toEqual(['material', 'metal']);
    const gold = setChoice('hands', defaultConfig(), 'metal', 'gold-rose');
    expect(gold.hands).toMatchObject({ material: 'metal', metal: 'gold-rose' });
    const lacquer = setChoice('hands', gold, 'material', 'lacquer');
    expect(ids('hands', lacquer)).toEqual(['material', 'lacquer']);
    expect(setTint('hands', lacquer, 'lacquer', '#b83d91').hands).toMatchObject({
      material: 'lacquer',
      metal: 'gold-rose',
      color: '#B83D91',
    });
  });

  it('la trotteuse suit les aiguilles, ou prend une couleur, et peut copier celle du cadran', () => {
    const config = defaultConfig();
    config.hands.second.color = 'match';
    const [seconds] = partCapabilities('seconds', config).settings as TintSetting[];
    expect(seconds).toMatchObject({ value: 'hands', sources: ['hands'], metal: true });
    expect(seconds!.copies).toEqual([{ from: 'dial', color: '#111317' }]);
    expect(setTint('seconds', config, 'seconds', '#f0561d').hands.second.color).toBe('#F0561D');
    expect(setTint('seconds', config, 'seconds', 'hands').hands.second.color).toBe('match');
  });
});

describe('texte du cadran', () => {
  it('saisit la marque et la seconde ligne, dans la longueur permise', () => {
    let config = setText('dial', defaultConfig(), 'brand', 'Épure');
    config = setText('dial', config, 'line2', 'Automatique · fait main · série limitée 001');
    expect(config.dial.text.brand).toBe('Épure');
    expect(config.dial.text.line2).toHaveLength(32);
    const brand = partCapabilities('dial', config).settings.find((s) => s.id === 'brand');
    expect(brand).toMatchObject({ kind: 'text', section: 'marking', value: 'Épure' });
  });
});

describe('index', () => {
  it('proposent métal appliqué, laque ou impression, chacun avec sa teinte', () => {
    expect(ids('indices')).toEqual(['material', 'metal']);
    let config = setChoice('indices', defaultConfig(), 'metal', 'gold-rose');
    expect(config.dial.indices).toMatchObject({ material: 'metal', metal: 'gold-rose' });
    config = setChoice('indices', config, 'material', 'lacquer');
    expect(ids('indices', config)).toEqual(['material', 'lacquer']);
    config = setChoice('indices', config, 'material', 'print');
    expect(ids('indices', config)).toEqual(['material', 'ink']);
    expect(setTint('indices', config, 'ink', '#123abc').dial.indices.color).toBe('#123ABC');
  });

  it('un index imprimé luminescent prend la teinte de son pigment', () => {
    const config = setChoice('indices', defaultConfig(), 'material', 'print');
    config.dial.indices.lume = 'c3';
    expect(ids('indices', config)).toEqual(['material']);
  });
});
