async function testDeleteTask() {
  const taskId = '6b29ddd6efe1a3951ae1072d';

  const response = await fetch(
    `http://localhost:5000/api/tasks/${taskId}`,
    {
      method: 'DELETE'
    }
  );

  console.log('Status code:', response.status);
  console.log('Response:', await response.json());
}

testDeleteTask();