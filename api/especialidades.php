<?php
require_once __DIR__ . '/_bootstrap.php';
require_login();

function listar_especialidades(): array
{
    return db()->query('SELECT id_especialidade AS id, id_especialidade, nome, descricao FROM especialidade ORDER BY nome')->fetchAll();
}

try {
    $pdo = db();
    if (metodo() === 'GET') {
        json_response(['success' => true, 'data' => listar_especialidades()]);
    }

    if (metodo() === 'POST') {
        $data = json_input();
        required($data, ['nome']);
        $stmt = $pdo->prepare('INSERT INTO especialidade (nome, descricao) VALUES (:nome, :descricao)');
        $stmt->execute([
            'nome' => trim((string)$data['nome']),
            'descricao' => trim((string)($data['descricao'] ?? '')),
        ]);
        json_response(['success' => true, 'message' => 'Especialidade cadastrada.', 'data' => listar_especialidades()]);
    }

    if (metodo() === 'PUT') {
        $id = query_id();
        if (!$id) json_response(['success' => false, 'message' => 'ID não informado.'], 422);
        $data = json_input();
        required($data, ['nome']);
        $stmt = $pdo->prepare('UPDATE especialidade SET nome=:nome, descricao=:descricao WHERE id_especialidade=:id');
        $stmt->execute([
            'nome' => trim((string)$data['nome']),
            'descricao' => trim((string)($data['descricao'] ?? '')),
            'id' => $id,
        ]);
        json_response(['success' => true, 'message' => 'Especialidade atualizada.', 'data' => listar_especialidades()]);
    }

    if (metodo() === 'DELETE') {
        $id = query_id();
        if (!$id) json_response(['success' => false, 'message' => 'ID não informado.'], 422);
        $uso = $pdo->prepare('SELECT COUNT(*) FROM tipo_procedimento WHERE id_especialidade=:id');
        $uso->execute(['id' => $id]);
        if ((int)$uso->fetchColumn() > 0) {
            json_response(['success' => false, 'message' => 'Não é possível excluir: especialidade vinculada a procedimentos.'], 409);
        }
        $pdo->prepare('DELETE FROM dentista_especialidade WHERE id_especialidade=:id')->execute(['id' => $id]);
        $pdo->prepare('DELETE FROM especialidade WHERE id_especialidade=:id')->execute(['id' => $id]);
        json_response(['success' => true, 'message' => 'Especialidade excluída.', 'data' => listar_especialidades()]);
    }

    json_response(['success' => false, 'message' => 'Método não permitido.'], 405);
} catch (Throwable $e) {
    json_response(['success' => false, 'message' => 'Erro: ' . $e->getMessage()], 500);
}
