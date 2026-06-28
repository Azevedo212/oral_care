<?php
require_once __DIR__ . '/_bootstrap.php';
require_login();

try {
    $pdo = db();
    $idEvolucao = isset($_GET['id_evolucao']) ? (int)$_GET['id_evolucao'] : null;
    if (!$idEvolucao) json_response(['success' => false, 'message' => 'ID da evolução não informado.'], 422);

    if (metodo() === 'GET') {
        $stmt = $pdo->prepare('SELECT id_odontograma AS id, id_odontograma, id_evolucao, condicao, face, numero_dente, observacao FROM odontograma WHERE id_evolucao=:id ORDER BY numero_dente, face');
        $stmt->execute(['id' => $idEvolucao]);
        json_response(['success' => true, 'data' => $stmt->fetchAll()]);
    }

    if (metodo() === 'PUT' || metodo() === 'POST') {
        $data = json_input();
        $rows = $data['rows'] ?? $data['odontograma'] ?? [];
        if (!is_array($rows)) json_response(['success' => false, 'message' => 'Formato de odontograma inválido.'], 422);

        $pdo->beginTransaction();
        $pdo->prepare('DELETE FROM odontograma WHERE id_evolucao=:id')->execute(['id' => $idEvolucao]);
        $stmt = $pdo->prepare('INSERT INTO odontograma (id_evolucao, condicao, face, numero_dente, observacao) VALUES (:id_evolucao, :condicao, :face, :numero_dente, :observacao)');
        foreach ($rows as $r) {
            $numero = (int)($r['numero_dente'] ?? 0);
            if ($numero <= 0) continue;
            $stmt->execute([
                'id_evolucao' => $idEvolucao,
                'condicao' => trim((string)($r['condicao'] ?? '')),
                'face' => strtoupper(trim((string)($r['face'] ?? ''))),
                'numero_dente' => $numero,
                'observacao' => trim((string)($r['observacao'] ?? '')),
            ]);
        }
        $pdo->commit();
        json_response(['success' => true, 'message' => 'Odontograma salvo.']);
    }

    json_response(['success' => false, 'message' => 'Método não permitido.'], 405);
} catch (Throwable $e) {
    if (isset($pdo) && $pdo->inTransaction()) $pdo->rollBack();
    json_response(['success' => false, 'message' => 'Erro: ' . $e->getMessage()], 500);
}
