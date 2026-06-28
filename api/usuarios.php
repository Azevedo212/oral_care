<?php
require_once __DIR__ . '/_bootstrap.php';
require_login();

function listar_perfis(): array
{
    return db()->query('SELECT id_perfil, nome, descricao FROM perfil ORDER BY id_perfil')->fetchAll();
}

function listar_usuarios(): array
{
    $sql = "SELECT u.id_usuario AS id, u.id_usuario, u.id_perfil, u.nome, u.login, u.ativo,
                   p.nome AS perfil_nome, d.id_dentista, d.nome AS dentista_nome
            FROM usuario u
            INNER JOIN perfil p ON p.id_perfil = u.id_perfil
            LEFT JOIN dentista d ON d.id_usuario = u.id_usuario
            ORDER BY u.nome";
    $rows = db()->query($sql)->fetchAll();
    return array_map(function ($r) {
        $r['id'] = (int)$r['id'];
        $r['id_usuario'] = (int)$r['id_usuario'];
        $r['id_perfil'] = (int)$r['id_perfil'];
        $r['id_dentista'] = $r['id_dentista'] !== null ? (int)$r['id_dentista'] : null;
        $r['ativo'] = (int)$r['ativo'];
        $r['status'] = bool_to_status($r['ativo']);
        return $r;
    }, $rows);
}

try {
    $pdo = db();

    if (metodo() === 'GET') {
        json_response(['success' => true, 'data' => listar_usuarios(), 'perfis' => listar_perfis()]);
    }

    if (metodo() === 'POST') {
        $data = json_input();
        required($data, ['nome', 'login', 'senha']);
        $idPerfil = (int)($data['id_perfil'] ?? 0);
        if (!$idPerfil && !empty($data['perfil_nome'])) {
            $stmt = $pdo->prepare('SELECT id_perfil FROM perfil WHERE nome=:nome');
            $stmt->execute(['nome' => $data['perfil_nome']]);
            $idPerfil = (int)$stmt->fetchColumn();
        }
        if (!$idPerfil) json_response(['success' => false, 'message' => 'Informe o perfil.'], 422);

        $stmt = $pdo->prepare('INSERT INTO usuario (id_perfil, nome, login, senha_hash, ativo) VALUES (:id_perfil, :nome, :login, :senha_hash, :ativo)');
        $stmt->execute([
            'id_perfil' => $idPerfil,
            'nome' => trim((string)$data['nome']),
            'login' => trim((string)$data['login']),
            'senha_hash' => password_hash((string)$data['senha'], PASSWORD_DEFAULT),
            'ativo' => status_to_bool($data['ativo'] ?? $data['status'] ?? 'Ativo'),
        ]);
        json_response(['success' => true, 'message' => 'Usuário cadastrado.', 'data' => listar_usuarios(), 'perfis' => listar_perfis()]);
    }

    if (metodo() === 'PUT') {
        $id = query_id();
        if (!$id) json_response(['success' => false, 'message' => 'ID não informado.'], 422);
        $data = json_input();
        required($data, ['nome', 'login', 'id_perfil']);
        $params = [
            'id_perfil' => (int)$data['id_perfil'],
            'nome' => trim((string)$data['nome']),
            'login' => trim((string)$data['login']),
            'ativo' => status_to_bool($data['ativo'] ?? $data['status'] ?? 'Ativo'),
            'id' => $id,
        ];
        $sql = 'UPDATE usuario SET id_perfil=:id_perfil, nome=:nome, login=:login, ativo=:ativo';
        if (!empty($data['senha'])) {
            $sql .= ', senha_hash=:senha_hash';
            $params['senha_hash'] = password_hash((string)$data['senha'], PASSWORD_DEFAULT);
        }
        $sql .= ' WHERE id_usuario=:id';
        $pdo->prepare($sql)->execute($params);
        json_response(['success' => true, 'message' => 'Usuário atualizado.', 'data' => listar_usuarios(), 'perfis' => listar_perfis()]);
    }

    if (metodo() === 'DELETE') {
        $id = query_id();
        if (!$id) json_response(['success' => false, 'message' => 'ID não informado.'], 422);
        if ($id === (int)($_SESSION['usuario']['id_usuario'] ?? 0)) {
            json_response(['success' => false, 'message' => 'Você não pode excluir o usuário logado.'], 409);
        }
        $uso = $pdo->prepare('SELECT (SELECT COUNT(*) FROM dentista WHERE id_usuario=:id1) + (SELECT COUNT(*) FROM agendamento WHERE id_usuario=:id2)');
        $uso->execute(['id1' => $id, 'id2' => $id]);
        if ((int)$uso->fetchColumn() > 0) {
            json_response(['success' => false, 'message' => 'Não é possível excluir: usuário vinculado a dentista/agendamento. Marque como inativo.'], 409);
        }
        $pdo->prepare('DELETE FROM usuario WHERE id_usuario=:id')->execute(['id' => $id]);
        json_response(['success' => true, 'message' => 'Usuário excluído.', 'data' => listar_usuarios(), 'perfis' => listar_perfis()]);
    }

    json_response(['success' => false, 'message' => 'Método não permitido.'], 405);
} catch (Throwable $e) {
    json_response(['success' => false, 'message' => 'Erro: ' . $e->getMessage()], 500);
}
