export const lab = {
    hp: 301,
    poisonedHP: 264,
    damage: 37,
    branches: 36,
    turn: 8,
    game: 66,
    stages: {
        en: ['Switch in', 'End of turn', 'Replace ally'],
        zh: ['先换入', '回合末', '再补位'],
        ja: ['最初の交代', 'ターン終了時', '倒れた味方の補充'],
    },
    cases: [
        {
            order: 'pao',
            hazard: 'spikes',
            hp: [301, 264, 264],
            en: [
                'Chien-Pao takes the first opening and is poisoned on entry.',
                'Poison removes 37 HP at the end of the turn.',
                'Scizor enters after the tick. Chien-Pao starts the next choice below full HP.',
            ],
            zh: [
                '古剑豹先进场，踩到毒菱后中毒。',
                '回合末毒伤结算，古剑豹损失 37 HP。',
                '巨钳螳螂随后补位。到下次选招，古剑豹已失去满血条件。',
            ],
            ja: [
                'パオジアンを先に出すと、どくびしを踏んで毒状態になる。',
                'ターン終了時、毒でパオジアンのHPが37減る。',
                '続いてハッサムが場に出る。次の行動を選ぶとき、パオジアンのHPはすでに満タンを下回っている。',
            ],
        },
        {
            order: 'scizor',
            hazard: 'spikes',
            hp: [301, 301, 301],
            en: [
                'Scizor takes the first opening. Its Steel typing avoids poison.',
                'Chien-Pao is on the bench when poison would tick.',
                'Chien-Pao is poisoned on entry after the tick. Its Focus Sash is still live at the next choice.',
            ],
            zh: [
                '巨钳螳螂先进场，钢属性使它免受毒菱影响。',
                '毒伤结算时，古剑豹还在后排。',
                '古剑豹补位时中毒，到下次选招仍是满血，气势披带可以触发。',
            ],
            ja: [
                'ハッサムを先に出す。はがねタイプなので、どくびしで毒にならない。',
                '毒ダメージのタイミングでは、パオジアンはまだ控えにいる。',
                'ターン終了時の処理が済んでから、パオジアンが場に出て毒になる。次の行動を選ぶときはHPが満タンなので、きあいのタスキは発動できる。',
            ],
        },
        {
            order: 'pao',
            hazard: 'clear',
            hp: [301, 301, 301],
            en: [
                'Chien-Pao comes in on a clear field.',
                'There is no poison tick.',
                'Scizor fills the second opening. Focus Sash is intact.',
            ],
            zh: [
                '古剑豹先上，场地没有毒菱。',
                '回合末没有毒伤。',
                '巨钳螳螂随后进场，古剑豹仍能触发气势披带。',
            ],
            ja: [
                'どくびしのない場にパオジアンを先に出す。',
                'ターン終了時の毒ダメージは発生しない。',
                '続いてハッサムが場に出る。パオジアンのきあいのタスキは発動できる。',
            ],
        },
        {
            order: 'scizor',
            hazard: 'clear',
            hp: [301, 301, 301],
            en: [
                'Scizor is sent in while Chien-Pao waits.',
                'Chien-Pao stays at full health on the bench.',
                'Chien-Pao enters on a clear field with Focus Sash intact.',
            ],
            zh: [
                '巨钳螳螂先上，古剑豹留在后排。',
                '古剑豹在后排保持满血。',
                '古剑豹随后进场，气势披带仍满足触发条件。',
            ],
            ja: [
                'ハッサムを先に出し、パオジアンは控えに残す。',
                'パオジアンは控えでHPが満タンのまま。',
                'あとからパオジアンを出す。どくびしはなく、きあいのタスキが発動する条件を満たしている。',
            ],
        },
    ],
};
export function getSwitchCase(order, hazard) {
    return lab.cases.find((entry) => entry.order === order && entry.hazard === hazard);
}
