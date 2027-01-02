package com.ikykalok.mail.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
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
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ikykalok.mail.data.CalendarEventItem
import com.ikykalok.mail.ui.theme.PlusJakartaFont
import com.ikykalok.mail.ui.theme.WorkspaceColors
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@Composable
fun CalendarScreen(
    events: List<CalendarEventItem>,
    onOpenDrawer: () -> Unit,
    onCreateEvent: (title: String, description: String?, startAt: Long, endAt: Long, location: String?) -> Unit,
    onDeleteEvent: (String) -> Unit,
) {
    var showAddDialog by remember { mutableStateOf(false) }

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
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = "Calendar",
                    fontFamily = PlusJakartaFont,
                    fontWeight = FontWeight.Bold,
                    fontSize = 18.sp,
                    color = WorkspaceColors.InkDark,
                )
                Text(
                    text = "${events.size} scheduled events",
                    fontSize = 11.sp,
                    color = WorkspaceColors.SlateGray,
                )
            }
            Button(
                onClick = { showAddDialog = true },
                shape = RoundedCornerShape(10.dp),
                colors = ButtonDefaults.buttonColors(containerColor = WorkspaceColors.BlueMid),
                contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp),
            ) {
                Icon(Icons.Outlined.Add, contentDescription = null, modifier = Modifier.size(16.dp))
                Spacer(modifier = Modifier.width(4.dp))
                Text("Event", fontSize = 12.sp, fontWeight = FontWeight.Bold)
            }
        }
        HorizontalDivider(color = WorkspaceColors.BorderSubtle)

        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            if (events.isEmpty()) {
                item {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(14.dp))
                            .background(WorkspaceColors.White)
                            .border(1.dp, WorkspaceColors.BorderSubtle, RoundedCornerShape(14.dp))
                            .padding(24.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                    ) {
                        Icon(Icons.Outlined.CalendarMonth, contentDescription = null, tint = WorkspaceColors.MutedGray, modifier = Modifier.size(30.dp))
                        Spacer(modifier = Modifier.height(8.dp))
                        Text("No events scheduled", fontWeight = FontWeight.Bold, fontSize = 14.sp, color = WorkspaceColors.InkDark)
                        Text("Tap + Event to plan meetings or reminders.", fontSize = 12.sp, color = WorkspaceColors.SlateGray)
                    }
                }
            } else {
                items(events, key = { it.id }) { ev ->
                    val timeLabel = remember(ev.startAt) {
                        SimpleDateFormat("EEE, dd MMM • hh:mm a", Locale.getDefault()).format(Date(ev.startAt * 1000L))
                    }
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(14.dp))
                            .background(WorkspaceColors.White)
                            .border(1.dp, WorkspaceColors.BorderSubtle, RoundedCornerShape(14.dp))
                            .padding(14.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Box(
                            modifier = Modifier
                                .size(10.dp)
                                .clip(CircleShape)
                                .background(WorkspaceColors.BlueMid),
                        )
                        Spacer(modifier = Modifier.width(12.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text(ev.title, fontFamily = PlusJakartaFont, fontWeight = FontWeight.Bold, fontSize = 14.sp, color = WorkspaceColors.InkDark)
                            Text(timeLabel, fontSize = 12.sp, color = WorkspaceColors.SlateGray)
                            if (!ev.location.isNullOrBlank()) {
                                Text(ev.location, fontSize = 11.sp, color = WorkspaceColors.LinkBlue)
                            }
                        }
                        IconButton(onClick = { onDeleteEvent(ev.id) }) {
                            Icon(Icons.Outlined.DeleteOutline, contentDescription = "Delete", tint = WorkspaceColors.MutedGray, modifier = Modifier.size(18.dp))
                        }
                    }
                }
            }
        }
    }

    if (showAddDialog) {
        var title by remember { mutableStateOf("") }
        var location by remember { mutableStateOf("") }
        var hoursAhead by remember { mutableStateOf("24") }
        AlertDialog(
            onDismissRequest = { showAddDialog = false },
            containerColor = WorkspaceColors.White,
            title = { Text("New Calendar Event", fontWeight = FontWeight.Bold) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    OutlinedTextField(value = title, onValueChange = { title = it }, label = { Text("Title") }, singleLine = true)
                    OutlinedTextField(value = location, onValueChange = { location = it }, label = { Text("Location / Link (optional)") }, singleLine = true)
                    OutlinedTextField(value = hoursAhead, onValueChange = { hoursAhead = it.filter { c -> c.isDigit() } }, label = { Text("Starts in (hours from now)") }, singleLine = true)
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        if (title.isNotBlank()) {
                            val now = System.currentTimeMillis() / 1000L
                            val offset = (hoursAhead.toLongOrNull() ?: 24L) * 3600L
                            val start = now + offset
                            onCreateEvent(title.trim(), null, start, start + 3600L, location.trim().ifBlank { null })
                            showAddDialog = false
                        }
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = WorkspaceColors.BlueMid),
                ) {
                    Text("Save", color = Color.White)
                }
            },
            dismissButton = {
                TextButton(onClick = { showAddDialog = false }) { Text("Cancel") }
            },
        )
    }
}
