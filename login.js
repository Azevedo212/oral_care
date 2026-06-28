async function handleLogin() {
  const email = document.getElementById('email').value.trim();
  const senha = document.getElementById('senha').value;
  const errorMsg = document.getElementById('errorMsg');
  const btn = document.getElementById('btnLogin');

  errorMsg.classList.remove('visible');

  if (!email || !senha) {
    errorMsg.textContent = 'Preencha o e-mail e a senha para continuar.';
    errorMsg.classList.add('visible');
    return;
  }

  btn.textContent = 'Entrando…';
  btn.disabled = true;

  try {
    const response = await fetch('api/auth/login.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ login: email, senha })
    });
    const result = await response.json();

    if (!result.success) {
      throw new Error(result.message || 'Login ou senha incorretos.');
    }

    window.location.href = 'sistema.html';
  } catch (error) {
    errorMsg.textContent = error.message;
    errorMsg.classList.add('visible');
    btn.textContent = 'Entrar';
    btn.disabled = false;
  }
}

function handleForgot(e) {
  e.preventDefault();
  alert('Recuperação de senha ainda não foi implementada. Solicite alteração ao administrador.');
}

document.addEventListener('keydown', function(e) {
  if (e.key === 'Enter') handleLogin();
});
