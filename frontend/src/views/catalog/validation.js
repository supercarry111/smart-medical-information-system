const singleLineControl = /[\u0000-\u001f\u007f-\u009f]/
const multilineControl = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]/

export function requiredText(label, limit, multiline = false) {
  return value => {
    const raw = String(value ?? '')
    const text = raw.trim()
    if (!text) return '请填写' + label
    if ([...text].length > limit) return label + '最多 ' + limit + ' 个字符'
    if ((multiline ? multilineControl : singleLineControl).test(raw)) {
      return label + '含有不可见控制字符，请检查粘贴内容'
    }
    return ''
  }
}

export function catalogValidation(rules) {
  return {
    data: () => ({ errors: {} }),
    methods: {
      set(field, event) {
        const value = event.target.value
        this.$emit('field', field, value)
        if (this.errors[field]) this.$set(this.errors, field, rules[field](value))
      },
      validate() {
        this.errors = Object.fromEntries(Object.entries(rules)
          .map(([field, check]) => [field, check(this.form[field])]))
        const firstInvalid = Object.keys(this.errors).find(field => this.errors[field])
        if (firstInvalid) this.$refs[firstInvalid]?.focus()
        return !firstInvalid
      },
    },
  }
}
