<script setup lang="ts">
import { FormItem, Input } from 'ant-design-vue'
import { CAMPUS_VERIFICATION_LIMITS } from '../validation/verification.rules'
import type { CampusVerificationValues } from '../types/verification.types'

const values = defineModel<CampusVerificationValues>({ required: true })
</script>

<template>
  <FormItem label="学号" name="studentNumber">
    <Input
      v-model:value="values.studentNumber"
      :maxlength="CAMPUS_VERIFICATION_LIMITS.studentNumber"
      autocomplete="off"
      placeholder="请输入学号"
    />
  </FormItem>
  <FormItem label="姓名" name="realName">
    <Input
      v-model:value="values.realName"
      :maxlength="CAMPUS_VERIFICATION_LIMITS.realName"
      autocomplete="off"
      placeholder="请输入姓名"
    />
  </FormItem>
  <FormItem label="学校" name="schoolName">
    <Input
      v-model:value="values.schoolName"
      :maxlength="CAMPUS_VERIFICATION_LIMITS.schoolName"
      autocomplete="off"
      placeholder="请输入学校名称"
    />
  </FormItem>
  <FormItem label="校区" name="campusName">
    <Input
      v-model:value="values.campusName"
      :maxlength="CAMPUS_VERIFICATION_LIMITS.campusName"
      autocomplete="off"
      placeholder="请输入校区名称"
    />
  </FormItem>
</template>
