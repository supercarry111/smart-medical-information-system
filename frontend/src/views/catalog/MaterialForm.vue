<template>
  <div>
    <label>报销事项<input name="title" :value="form.title" required maxlength="100" @input="$emit('field', 'title', $event.target.value)"></label>
    <label>材料正文<textarea name="content" rows="9" required maxlength="4000" :value="form.content"
      @input="$emit('field', 'content', $event.target.value)"></textarea>{{ (form.content || '').length }} / 4000</label>
  </div>
</template>

<script>
export default { props: { form: Object } }
</script>
