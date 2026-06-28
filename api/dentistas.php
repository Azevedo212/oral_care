<?php
require_once __DIR__ . '/_bootstrap.php';
require_login();

function perfil_dentista_id(PDO $pdo): int
{
    $stmt = $pdo->query("SELECT id_perfil FROM perfil WHERE nome='DENTISTA' LIMIT 1");
    return (int)$stmt->fetchColumn();
}

function listar_dentistas(): array
{
    $sql = "SELECT d.*, u.login AS usuario_login, u.nome AS usuario_nome,
                   GROUP_CONCAT(de.id_especialidade ORDER BY de.id_especialidade) AS especialidades_ids
            FROM dentista d
            INNER JOIN usuario u ON u.id_usuario = d.id_usuario
            LEFT JOIN dentista_especialidade de ON de.id_dentista = d.id_dentista
            GROUP BY d.id_dentista
            ORDER BY d.nome";
    $rows = db()->query($sql)->fetchAll();
    return array_map(function ($r) {
        $ids = $r['especialidades_ids'] ? array_map('intval', explode(',', $r['especialidades_ids'])) : [];
        return [
            'id' => (int)$r['id_dentista'],
            'id_dentista' => (int)$r['id_dentista'],
            'id_usuario' => (int)$r['id_usuario'],
            'usuario_login' => $r['usuario_login'],
            'usuario_nome' => $r['usuario_nome'],
            'nome' => $r['nome'],
            'cpf' => $r['cpf'],
            'cro' => $r['cro'],
            'telefone' => $r['telefone'],
            'tel' => $r['telefone'],
            'ativo' => (int)$r['ativo'],
            'status' => bool_to_status((int)$r['ativo']),
            'especialidades' => $ids,
        ];
    }, $rows);
}

function salvar_especialidades(PDO $pdo, int $idDentista, array $ids): void
{
    $pdo->prepare('DELETE FROM dentista_especialidade WHERE id_dentista=:id')->execute(['id' => $idDentista]);
    $stmt = $pdo->prepare('INSERT INTO dentista_especialidade (id_dentista, id_especialidade) VALUES (:id_dentista, :id_especialidade)');
    foreach (array_unique(array_map('intval', $ids)) as $idEsp) {
        if ($idEsp > 0) {
            $stmt->execute(['id_dentista' => $idDentista, 'id_especialidade' => $idEsp]);
        }
    }
}

try {
    $pdo = db();

    if (metodo() === 'GET') {
        json_response(['success' => true, 'data' => listar_dentistas()]);
    }

    if (metodo() === 'POST') {
        $data = json_input();
        required($data, ['nome', 'cpf', 'cro', 'login', 'senha']);
        $cpf = only_digits((string)$data['cpf']);
        if (strlen($cpf) !== 11) json_response(['success' => false, 'message' => 'CPF deve ter 11 números.'], 422);

        $pdo->beginTransaction();
        $stmt = $pdo->prepare('INSERT INTO usuario (id_perfil, nome, login, senha_hash, ativo) VALUES (:id_perfil, :nome, :login, :senha_hash, :ativo)');
        $stmt->execute([
            'id_perfil' => perfil_dentista_id($pdo),
            'nome' => trim((string)$data['nome']),
            'login' => trim((string)$data['login']),
            'senha_hash' => password_hash((string)$data['senha'], PASSWORD_DEFAULT),
            'ativo' => status_to_bool($data['ativo'] ?? $data['status'] ?? 'Ativo'),
        ]);
        $idUsuario = (int)$pdo->lastInsertId();

        $stmt = $pdo->prepare('INSERT INTO dentista (id_usuario, nome, cpf, cro, telefone, ativo) VALUES (:id_usuario, :nome, :cpf, :cro, :telefone, :ativo)');
        $stmt->execute([
            'id_usuario' => $idUsuario,
            'nome' => trim((string)$data['nome']),
            'cpf' => $cpf,
            'cro' => trim((string)$data['cro']),
            'telefone' => trim((string)($data['telefone'] ?? $data['tel'] ?? '')),
            'ativo' => status_to_bool($data['ativo'] ?? $data['status'] ?? 'Ativo'),
        ]);
        $idDentista = (int)$pdo->lastInsertId();
        salvar_especialidades($pdo, $idDentista, $data['especialidades'] ?? []);
        $pdo->commit();
        json_response(['success' => true, 'message' => 'Dentista cadastrado.', 'data' => listar_dentistas()]);
    }

    if (metodo() === 'PUT') {
        $id = query_id();
        if (!$id) json_response(['success' => false, 'message' => 'ID não informado.'], 422);
        $data = json_input();
        required($data, ['nome', 'cpf', 'cro']);
        $cpf = only_digits((string)$data['cpf']);
        if (strlen($cpf) !== 11) json_response(['success' => false, 'message' => 'CPF deve ter 11 números.'], 422);

        $atual = $pdo->prepare('SELECT id_usuario FROM dentista WHERE id_dentista=:id');
        $atual->execute(['id' => $id]);
        $row = $atual->fetch();
        if (!$row) json_response(['success' => false, 'message' => 'Dentista não encontrado.'], 404);

        $pdo->beginTransaction();
        $stmt = $pdo->prepare('UPDATE dentista SET nome=:nome, cpf=:cpf, cro=:cro, telefone=:telefone, ativo=:ativo WHERE id_dentista=:id');
        $stmt->execute([
            'nome' => trim((string)$data['nome']),
            'cpf' => $cpf,
            'cro' => trim((string)$data['cro']),
            'telefone' => trim((string)($data['telefone'] ?? $data['tel'] ?? '')),
            'ativo' => status_to_bool($data['ativo'] ?? $data['status'] ?? 'Ativo'),
            'id' => $id,
        ]);
        $params = [
            'nome' => trim((string)$data['nome']),
            'ativo' => status_to_bool($data['ativo'] ?? $data['status'] ?? 'Ativo'),
            'id_usuario' => (int)$row['id_usuario'],
        ];
        $sql = 'UPDATE usuario SET nome=:nome, ativo=:ativo';
        if (!empty($data['login'])) {
            $sql .= ', login=:login';
            $params['login'] = trim((string)$data['login']);
        }
        if (!empty($data['senha'])) {
            $sql .= ', senha_hash=:senha_hash';
            $params['senha_hash'] = password_hash((string)$data['senha'], PASSWORD_DEFAULT);
        }
        $sql .= ' WHERE id_usuario=:id_usuario';
        $pdo->prepare($sql)->execute($params);
        salvar_especialidades($pdo, $id, $data['especialidades'] ?? []);
        $pdo->commit();
        json_response(['success' => true, 'message' => 'Dentista atualizado.', 'data' => listar_dentistas()]);
    }

    if (metodo() === 'DELETE') {
        $id = query_id();
        if (!$id) json_response(['success' => false, 'message' => 'ID não informado.'], 422);
        $uso = $pdo->prepare('SELECT (SELECT COUNT(*) FROM agendamento WHERE id_dentista=:id1) + (SELECT COUNT(*) FROM evolucao WHERE id_dentista=:id2)');
        $uso->execute(['id1' => $id, 'id2' => $id]);
        if ((int)$uso->fetchColumn() > 0) {
            json_response(['success' => false, 'message' => 'Não é possível excluir: dentista possui agendamentos ou evoluções. Marque como inativo.'], 409);
        }
        $row = $pdo->prepare('SELECT id_usuario FROM dentista WHERE id_dentista=:id');
        $row->execute(['id' => $id]);
        $idUsuario = $row->fetchColumn();
        $pdo->beginTransaction();
        $pdo->prepare('DELETE FROM dentista_especialidade WHERE id_dentista=:id')->execute(['id' => $id]);
        $pdo->prepare('DELETE FROM dentista WHERE id_dentista=:id')->execute(['id' => $id]);
        if ($idUsuario) $pdo->prepare('UPDATE usuario SET ativo=0 WHERE id_usuario=:id')->execute(['id' => $idUsuario]);
        $pdo->commit();
        json_response(['success' => true, 'message' => 'Dentista removido.', 'data' => listar_dentistas()]);
    }

    json_response(['success' => false, 'message' => 'Método não permitido.'], 405);
} catch (Throwable $e) {
    if (isset($pdo) && $pdo->inTransaction()) $pdo->rollBack();
    json_response(['success' => false, 'message' => 'Erro: ' . $e->getMessage()], 500);
}
