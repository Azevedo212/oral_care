<?php
require_once __DIR__ . '/_bootstrap.php';
require_login();

function paciente_basico(array $r): array
{
    return [
        'id' => (int)$r['id_paciente'],
        'id_paciente' => (int)$r['id_paciente'],
        'nome' => $r['nome'],
        'cpf' => $r['cpf'],
        'data_nascimento' => $r['data_nascimento'],
        'sexo' => $r['sexo'],
        'telefone' => $r['telefone'],
        'email' => $r['email'],
        'observacoes' => $r['observacoes'],
        'ativo' => (int)$r['ativo'],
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

try {
    $pdo = db();

    if (metodo() !== 'GET') {
        json_response(['success' => false, 'message' => 'Método não permitido.'], 405);
    }

    $idPaciente = isset($_GET['id_paciente']) ? (int)$_GET['id_paciente'] : null;

    if (!$idPaciente) {
        $sql = "SELECT p.id_paciente, p.nome, p.cpf, p.data_nascimento, p.sexo, p.telefone, p.email, p.observacoes, p.ativo,
                       e.cep, e.logradouro, e.numero, e.bairro, e.cidade, e.estado
                FROM paciente p
                LEFT JOIN endereco e ON e.id_endereco = p.id_endereco
                ORDER BY p.nome";
        $rows = $pdo->query($sql)->fetchAll();
        json_response(['success' => true, 'data' => array_map('paciente_basico', $rows)]);
    }

    $stmt = $pdo->prepare("SELECT p.id_paciente, p.nome, p.cpf, p.data_nascimento, p.sexo, p.telefone, p.email, p.observacoes, p.ativo,
                                  e.cep, e.logradouro, e.numero, e.bairro, e.cidade, e.estado
                           FROM paciente p
                           LEFT JOIN endereco e ON e.id_endereco = p.id_endereco
                           WHERE p.id_paciente=:id");
    $stmt->execute(['id' => $idPaciente]);
    $paciente = $stmt->fetch();
    if (!$paciente) json_response(['success' => false, 'message' => 'Paciente não encontrado.'], 404);

    $pr = $pdo->prepare('SELECT * FROM prontuario WHERE id_paciente=:id');
    $pr->execute(['id' => $idPaciente]);
    $prontuario = $pr->fetch();
    if (!$prontuario) {
        $pdo->prepare('INSERT INTO prontuario (id_paciente) VALUES (:id)')->execute(['id' => $idPaciente]);
        $pr->execute(['id' => $idPaciente]);
        $prontuario = $pr->fetch();
    }

    $ags = $pdo->prepare("SELECT a.*, d.nome AS dentista_nome, tp.nome AS procedimento_nome,
                                 TIMESTAMPDIFF(MINUTE, a.data_hora_inicio, a.data_hora_fim) AS duracao
                          FROM agendamento a
                          INNER JOIN dentista d ON d.id_dentista = a.id_dentista
                          LEFT JOIN tipo_procedimento tp ON tp.id_tipo_procedimento = a.id_tipo_procedimento
                          WHERE a.id_paciente=:id
                          ORDER BY a.data_hora_inicio DESC");
    $ags->execute(['id' => $idPaciente]);
    $agendamentos = array_map(function ($r) {
        $dt = new DateTime($r['data_hora_inicio']);
        return [
            'id' => (int)$r['id_agendamento'],
            'id_agendamento' => (int)$r['id_agendamento'],
            'data' => $dt->format('Y-m-d'),
            'hora' => $dt->format('H:i'),
            'duracao' => (int)$r['duracao'],
            'dentista_nome' => $r['dentista_nome'],
            'procedimento_nome' => $r['procedimento_nome'],
            'status' => status_agendamento_to_front($r['status']),
        ];
    }, $ags->fetchAll());

    $ev = $pdo->prepare("SELECT e.*, d.nome AS dentista_nome,
                                (SELECT COUNT(*) FROM odontograma o WHERE o.id_evolucao = e.id_evolucao) AS total_odontograma
                         FROM evolucao e
                         INNER JOIN dentista d ON d.id_dentista = e.id_dentista
                         WHERE e.id_prontuario=:id
                         ORDER BY e.data_atendimento DESC");
    $ev->execute(['id' => $prontuario['id_prontuario']]);
    $evolucoes = array_map(function ($r) {
        $r['id'] = (int)$r['id_evolucao'];
        $r['id_evolucao'] = (int)$r['id_evolucao'];
        $r['id_prontuario'] = (int)$r['id_prontuario'];
        $r['id_dentista'] = (int)$r['id_dentista'];
        $r['id_agendamento'] = $r['id_agendamento'] !== null ? (int)$r['id_agendamento'] : null;
        $r['total_odontograma'] = (int)$r['total_odontograma'];
        return $r;
    }, $ev->fetchAll());

    json_response([
        'success' => true,
        'paciente' => paciente_basico($paciente),
        'prontuario' => [
            'id' => (int)$prontuario['id_prontuario'],
            'id_prontuario' => (int)$prontuario['id_prontuario'],
            'id_paciente' => (int)$prontuario['id_paciente'],
            'criado_em' => $prontuario['criado_em'],
        ],
        'agendamentos' => $agendamentos,
        'evolucoes' => $evolucoes,
    ]);
} catch (Throwable $e) {
    json_response(['success' => false, 'message' => 'Erro: ' . $e->getMessage()], 500);
}
