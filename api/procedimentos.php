<?php
require_once __DIR__ . '/_bootstrap.php';
require_login();

function listar_procedimentos(): array
{
    $sql = "SELECT tp.id_tipo_procedimento AS id, tp.id_tipo_procedimento, tp.id_especialidade,
                   tp.nome, tp.duracao_minutos, e.nome AS especialidade_nome
            FROM tipo_procedimento tp
            LEFT JOIN especialidade e ON e.id_especialidade = tp.id_especialidade
            ORDER BY tp.nome";
    return db()->query($sql)->fetchAll();
}

try {
    $pdo = db();
    if (metodo() === 'GET') {
        json_response(['success' => true, 'data' => listar_procedimentos()]);
    }

    if (metodo() === 'POST') {
        $data = json_input();
        required($data, ['nome']);
        $stmt = $pdo->prepare('INSERT INTO tipo_procedimento (id_especialidade, nome, duracao_minutos) VALUES (:id_especialidade, :nome, :duracao)');
        $stmt->execute([
            'id_especialidade' => !empty($data['id_especialidade']) ? (int)$data['id_especialidade'] : null,
            'nome' => trim((string)$data['nome']),
            'duracao' => isset($data['duracao_minutos']) ? (int)$data['duracao_minutos'] : (int)($data['duracao'] ?? 0),
        ]);
        json_response(['success' => true, 'message' => 'Procedimento cadastrado.', 'data' => listar_procedimentos()]);
    }

    if (metodo() === 'PUT') {
        $id = query_id();
        if (!$id) json_response(['success' => false, 'message' => 'ID não informado.'], 422);
        $data = json_input();
        required($data, ['nome']);
        $stmt = $pdo->prepare('UPDATE tipo_procedimento SET id_especialidade=:id_especialidade, nome=:nome, duracao_minutos=:duracao WHERE id_tipo_procedimento=:id');
        $stmt->execute([
            'id_especialidade' => !empty($data['id_especialidade']) ? (int)$data['id_especialidade'] : null,
            'nome' => trim((string)$data['nome']),
            'duracao' => isset($data['duracao_minutos']) ? (int)$data['duracao_minutos'] : (int)($data['duracao'] ?? 0),
            'id' => $id,
        ]);
        json_response(['success' => true, 'message' => 'Procedimento atualizado.', 'data' => listar_procedimentos()]);
    }

    if (metodo() === 'DELETE') {
        $id = query_id();
        if (!$id) json_response(['success' => false, 'message' => 'ID não informado.'], 422);
        $uso = $pdo->prepare('SELECT COUNT(*) FROM agendamento WHERE id_tipo_procedimento=:id');
        $uso->execute(['id' => $id]);
        if ((int)$uso->fetchColumn() > 0) {
            json_response(['success' => false, 'message' => 'Não é possível excluir: procedimento vinculado a agendamentos.'], 409);
        }
        $pdo->prepare('DELETE FROM tipo_procedimento WHERE id_tipo_procedimento=:id')->execute(['id' => $id]);
        json_response(['success' => true, 'message' => 'Procedimento excluído.', 'data' => listar_procedimentos()]);
    }

    json_response(['success' => false, 'message' => 'Método não permitido.'], 405);
} catch (Throwable $e) {
    json_response(['success' => false, 'message' => 'Erro: ' . $e->getMessage()], 500);
}
