<?php
require_once __DIR__ . '/_bootstrap.php';
require_login();

function paciente_row_to_front(array $r): array
{
    return [
        'id' => (int)$r['id_paciente'],
        'id_paciente' => (int)$r['id_paciente'],
        'id_endereco' => $r['id_endereco'] !== null ? (int)$r['id_endereco'] : null,
        'nome' => $r['nome'],
        'cpf' => $r['cpf'],
        'data_nascimento' => $r['data_nascimento'],
        'datanasc' => $r['data_nascimento'],
        'sexo' => $r['sexo'],
        'telefone' => $r['telefone'],
        'tel' => $r['telefone'],
        'email' => $r['email'],
        'observacoes' => $r['observacoes'],
        'obs' => $r['observacoes'],
        'ativo' => (int)$r['ativo'],
        'status' => bool_to_status((int)$r['ativo']),
        'endereco' => [
            'cep' => $r['cep'],
            'logradouro' => $r['logradouro'],
            'numero' => $r['numero'],
            'bairro' => $r['bairro'],
            'cidade' => $r['cidade'],
            'estado' => $r['estado'],
        ],
    ];
}

function buscar_pacientes(): array
{
    $sql = "SELECT p.*, e.cep, e.logradouro, e.numero, e.bairro, e.cidade, e.estado
            FROM paciente p
            LEFT JOIN endereco e ON e.id_endereco = p.id_endereco
            ORDER BY p.nome";
    return array_map('paciente_row_to_front', db()->query($sql)->fetchAll());
}

function endereco_completo(array $e): bool
{
    return trim((string)($e['logradouro'] ?? '')) !== ''
        && trim((string)($e['cidade'] ?? '')) !== ''
        && trim((string)($e['estado'] ?? '')) !== ''
        && only_digits((string)($e['cep'] ?? '')) !== '';
}

function salvar_endereco(PDO $pdo, array $data, ?int $idAtual = null): ?int
{
    $e = $data['endereco'] ?? $data;
    $temAlgum = trim((string)($e['logradouro'] ?? $data['logradouro'] ?? '')) !== ''
        || trim((string)($e['cidade'] ?? $data['cidade'] ?? '')) !== ''
        || only_digits((string)($e['cep'] ?? $data['cep'] ?? '')) !== '';

    if (!$temAlgum) {
        return $idAtual;
    }

    $endereco = [
        'bairro' => trim((string)($e['bairro'] ?? $data['bairro'] ?? '')),
        'numero' => trim((string)($e['numero'] ?? $data['numero'] ?? '')),
        'logradouro' => trim((string)($e['logradouro'] ?? $data['logradouro'] ?? '')),
        'cidade' => trim((string)($e['cidade'] ?? $data['cidade'] ?? '')),
        'estado' => strtoupper(substr(trim((string)($e['estado'] ?? $data['estado'] ?? '')), 0, 2)),
        'cep' => only_digits((string)($e['cep'] ?? $data['cep'] ?? '')),
    ];

    if ($endereco['logradouro'] === '' || $endereco['cidade'] === '' || $endereco['estado'] === '' || $endereco['cep'] === '') {
        json_response(['success' => false, 'message' => 'Endereço incompleto. Informe logradouro, cidade, estado e CEP.'], 422);
    }

    if ($idAtual) {
        $sql = "UPDATE endereco SET bairro=:bairro, numero=:numero, logradouro=:logradouro, cidade=:cidade, estado=:estado, cep=:cep WHERE id_endereco=:id";
        $stmt = $pdo->prepare($sql);
        $stmt->execute($endereco + ['id' => $idAtual]);
        return $idAtual;
    }

    $sql = "INSERT INTO endereco (bairro, numero, logradouro, cidade, estado, cep)
            VALUES (:bairro, :numero, :logradouro, :cidade, :estado, :cep)";
    $stmt = $pdo->prepare($sql);
    $stmt->execute($endereco);
    return (int)$pdo->lastInsertId();
}

try {
    $pdo = db();

    if (metodo() === 'GET') {
        json_response(['success' => true, 'data' => buscar_pacientes()]);
    }

    if (metodo() === 'POST') {
        $data = json_input();
        required($data, ['nome', 'cpf']);

        $cpf = only_digits((string)$data['cpf']);
        $sexo = sexo_to_db((string)($data['sexo'] ?? ''));
        $dataNascimento = $data['data_nascimento'] ?? $data['datanasc'] ?? '';

        if (strlen($cpf) !== 11) {
            json_response(['success' => false, 'message' => 'CPF deve ter 11 números.'], 422);
        }
        if (!$sexo) {
            json_response(['success' => false, 'message' => 'Sexo deve ser M, F ou O.'], 422);
        }
        if (trim((string)$dataNascimento) === '') {
            json_response(['success' => false, 'message' => 'Informe a data de nascimento.'], 422);
        }

        $pdo->beginTransaction();
        $idEndereco = salvar_endereco($pdo, $data);

        $sql = "INSERT INTO paciente (id_endereco, nome, cpf, data_nascimento, sexo, telefone, email, observacoes, ativo)
                VALUES (:id_endereco, :nome, :cpf, :data_nascimento, :sexo, :telefone, :email, :observacoes, :ativo)";
        $stmt = $pdo->prepare($sql);
        $stmt->execute([
            'id_endereco' => $idEndereco,
            'nome' => trim((string)$data['nome']),
            'cpf' => $cpf,
            'data_nascimento' => $dataNascimento,
            'sexo' => $sexo,
            'telefone' => trim((string)($data['telefone'] ?? $data['tel'] ?? '')),
            'email' => trim((string)($data['email'] ?? '')),
            'observacoes' => trim((string)($data['observacoes'] ?? $data['obs'] ?? '')),
            'ativo' => status_to_bool($data['ativo'] ?? $data['status'] ?? 'Ativo'),
        ]);
        $idPaciente = (int)$pdo->lastInsertId();

        $stmt = $pdo->prepare("INSERT INTO prontuario (id_paciente) VALUES (:id_paciente)");
        $stmt->execute(['id_paciente' => $idPaciente]);

        $pdo->commit();
        json_response(['success' => true, 'message' => 'Paciente cadastrado.', 'data' => buscar_pacientes()]);
    }

    if (metodo() === 'PUT') {
        $id = query_id();
        if (!$id) json_response(['success' => false, 'message' => 'ID não informado.'], 422);
        $data = json_input();
        required($data, ['nome', 'cpf']);

        $cpf = only_digits((string)$data['cpf']);
        $sexo = sexo_to_db((string)($data['sexo'] ?? ''));
        $dataNascimento = $data['data_nascimento'] ?? $data['datanasc'] ?? '';
        if (strlen($cpf) !== 11) json_response(['success' => false, 'message' => 'CPF deve ter 11 números.'], 422);
        if (!$sexo) json_response(['success' => false, 'message' => 'Sexo deve ser M, F ou O.'], 422);
        if (trim((string)$dataNascimento) === '') json_response(['success' => false, 'message' => 'Informe a data de nascimento.'], 422);

        $atual = $pdo->prepare('SELECT id_endereco FROM paciente WHERE id_paciente = :id');
        $atual->execute(['id' => $id]);
        $row = $atual->fetch();
        if (!$row) json_response(['success' => false, 'message' => 'Paciente não encontrado.'], 404);

        $pdo->beginTransaction();
        $idEndereco = salvar_endereco($pdo, $data, $row['id_endereco'] !== null ? (int)$row['id_endereco'] : null);

        $sql = "UPDATE paciente SET id_endereco=:id_endereco, nome=:nome, cpf=:cpf, data_nascimento=:data_nascimento,
                sexo=:sexo, telefone=:telefone, email=:email, observacoes=:observacoes, ativo=:ativo
                WHERE id_paciente=:id";
        $stmt = $pdo->prepare($sql);
        $stmt->execute([
            'id_endereco' => $idEndereco,
            'nome' => trim((string)$data['nome']),
            'cpf' => $cpf,
            'data_nascimento' => $dataNascimento,
            'sexo' => $sexo,
            'telefone' => trim((string)($data['telefone'] ?? $data['tel'] ?? '')),
            'email' => trim((string)($data['email'] ?? '')),
            'observacoes' => trim((string)($data['observacoes'] ?? $data['obs'] ?? '')),
            'ativo' => status_to_bool($data['ativo'] ?? $data['status'] ?? 'Ativo'),
            'id' => $id,
        ]);
        $pdo->commit();
        json_response(['success' => true, 'message' => 'Paciente atualizado.', 'data' => buscar_pacientes()]);
    }

    if (metodo() === 'DELETE') {
        $id = query_id();
        if (!$id) json_response(['success' => false, 'message' => 'ID não informado.'], 422);

        $pdo->beginTransaction();
        $pr = $pdo->prepare('SELECT id_prontuario FROM prontuario WHERE id_paciente = :id');
        $pr->execute(['id' => $id]);
        $prontuario = $pr->fetch();
        if ($prontuario) {
            $evs = $pdo->prepare('SELECT id_evolucao FROM evolucao WHERE id_prontuario = :id_prontuario');
            $evs->execute(['id_prontuario' => $prontuario['id_prontuario']]);
            foreach ($evs->fetchAll() as $e) {
                $pdo->prepare('DELETE FROM odontograma WHERE id_evolucao = :id')->execute(['id' => $e['id_evolucao']]);
            }
            $pdo->prepare('DELETE FROM evolucao WHERE id_prontuario = :id')->execute(['id' => $prontuario['id_prontuario']]);
            $pdo->prepare('DELETE FROM prontuario WHERE id_prontuario = :id')->execute(['id' => $prontuario['id_prontuario']]);
        }
        $pdo->prepare('DELETE FROM agendamento WHERE id_paciente = :id')->execute(['id' => $id]);
        $pdo->prepare('DELETE FROM paciente WHERE id_paciente = :id')->execute(['id' => $id]);
        $pdo->commit();

        json_response(['success' => true, 'message' => 'Paciente excluído.', 'data' => buscar_pacientes()]);
    }

    json_response(['success' => false, 'message' => 'Método não permitido.'], 405);
} catch (Throwable $e) {
    if (isset($pdo) && $pdo->inTransaction()) $pdo->rollBack();
    json_response(['success' => false, 'message' => 'Erro: ' . $e->getMessage()], 500);
}
