import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeInstallments, validInstallments } from './installments.js';

test('identifica a parcela legada, conserva pontuação da descrição e indica o restante', () => {
    assert.deepEqual(describeInstallments('Geladeira Pai. (2/10)'), {
        description: 'Geladeira Pai.', current: 2, total: 10, remaining: 8,
    });
    assert.equal(describeInstallments('Geladeira Pai. (10/10)').remaining, 0);
    assert.deepEqual(describeInstallments('Geladeira Pai. (2/10)', 4, 12), {
        description: 'Geladeira Pai.', current: 4, total: 12, remaining: 8,
    });
});

test('trata sufixos fora dos limites e parênteses comuns como texto', () => {
    for (const description of ['Loja (0/10)', 'Loja (11/10)', 'Loja (reforma)',
        'Loja (2/10) extra', 'Loja (1/2147483648)', 'Loja (1/0)']) {
        assert.equal(describeInstallments(description), null);
    }
    for (const [current, total] of [[1, undefined], ['2', 10], [2.5, 10], [3, 2]]) {
        assert.equal(validInstallments(current, total), false);
    }
});
