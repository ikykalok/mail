package com.ikykalok.mail.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ikykalok.mail.data.TaskItem
import com.ikykalok.mail.ui.theme.PlusJakartaFont
import com.ikykalok.mail.ui.theme.WorkspaceColors

@Composable
fun TasksScreen(
    tasks: List<TaskItem>,
    onOpenDrawer: () -> Unit,
    onCreateTask: (title: String, dueDate: String?) -> Unit,
    onToggleTask: (TaskItem) -> Unit,
    onDeleteTask: (String) -> Unit,
) {
    var newTitle by remember { mutableStateOf("") }
    var newDue by remember { mutableStateOf("") }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(WorkspaceColors.ShellGray),
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(WorkspaceColors.White)
                .padding(horizontal = 16.dp, vertical = 14.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            IconButton(onClick = onOpenDrawer, modifier = Modifier.size(34.dp)) {
                Icon(Icons.Outlined.Menu, contentDescription = "Menu", tint = WorkspaceColors.InkDark)
            }
            Spacer(modifier = Modifier.width(8.dp))
            Column {
                Text(
                    text = "Tasks & To-dos",
                    fontFamily = PlusJakartaFont,
                    fontWeight = FontWeight.Bold,
                    fontSize = 18.sp,
                    color = WorkspaceColors.InkDark,
                )
                Text(
                    text = "${tasks.count { !it.isCompleted }} pending • ${tasks.count { it.isCompleted }} completed",
                    fontSize = 11.sp,
                    color = WorkspaceColors.SlateGray,
                )
            }
        }
        HorizontalDivider(color = WorkspaceColors.BorderSubtle)

        Column(modifier = Modifier.padding(16.dp)) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(14.dp))
                    .background(WorkspaceColors.White)
                    .border(1.dp, WorkspaceColors.BorderSubtle, RoundedCornerShape(14.dp))
                    .padding(10.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                OutlinedTextField(
                    value = newTitle,
                    onValueChange = { newTitle = it },
                    placeholder = { Text("Add a new task...", fontSize = 13.sp) },
                    singleLine = true,
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = Color.Transparent,
                        unfocusedBorderColor = Color.Transparent,
                    ),
                    modifier = Modifier.weight(1f),
                )
                Button(
                    onClick = {
                        if (newTitle.isNotBlank()) {
                            onCreateTask(newTitle.trim(), newDue.trim().ifBlank { null })
                            newTitle = ""
                            newDue = ""
                        }
                    },
                    shape = RoundedCornerShape(10.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = WorkspaceColors.BlueMid),
                    contentPadding = PaddingValues(horizontal = 14.dp, vertical = 8.dp),
                ) {
                    Text("Add", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = Color.White)
                }
            }
        }

        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(horizontal = 16.dp, vertical = 4.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            items(tasks, key = { it.id }) { task ->
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(WorkspaceColors.White)
                        .border(1.dp, WorkspaceColors.BorderSubtle, RoundedCornerShape(12.dp))
                        .clickable { onToggleTask(task) }
                        .padding(horizontal = 12.dp, vertical = 10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Checkbox(
                        checked = task.isCompleted,
                        onCheckedChange = { onToggleTask(task) },
                        colors = CheckboxDefaults.colors(checkedColor = WorkspaceColors.BlueMid),
                    )
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = task.title,
                            fontFamily = PlusJakartaFont,
                            fontWeight = FontWeight.Medium,
                            fontSize = 14.sp,
                            color = if (task.isCompleted) WorkspaceColors.MutedGray else WorkspaceColors.InkDark,
                            textDecoration = if (task.isCompleted) TextDecoration.LineThrough else TextDecoration.None,
                        )
                        if (!task.dueDate.isNullOrBlank()) {
                            Text("Due: ${task.dueDate}", fontSize = 11.sp, color = WorkspaceColors.SlateGray)
                        }
                    }
                    IconButton(onClick = { onDeleteTask(task.id) }) {
                        Icon(Icons.Outlined.DeleteOutline, contentDescription = "Delete", tint = WorkspaceColors.MutedGray, modifier = Modifier.size(18.dp))
                    }
                }
            }
        }
    }
}
