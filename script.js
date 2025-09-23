// 全域變數
let students = [];
let seatingDatabase = []; // 座位資料庫
let groupTasks = ['組長', '工具長', '材料長', '整潔長', '秘書長', '小老師'];
let classroomTasks = ['班長', '副班長', '風紀股長', '學藝股長', '外掃股長', '內掃股長', '體育股長', '衛生股長', '資訊股長', '總務股長'];
let selectedTask = null;
let dragSrcSeatingId = null; // 儲存拖曳來源的座位代號
let currentSeatingMode = 'group';

// 在頁面載入後執行
document.addEventListener('DOMContentLoaded', () => {
    // 處理分組模式選擇
    const groupSeatingRadio = document.getElementById('groupSeating');
    const classroomSeatingRadio = document.getElementById('classroomSeating');
    const groupModeInputsDiv = document.getElementById('groupModeInputs');
    const classroomModeInputsDiv = document.getElementById('classroomModeInputs');

    groupSeatingRadio.addEventListener('change', () => {
        groupModeInputsDiv.classList.remove('hidden');
        classroomModeInputsDiv.classList.add('hidden');
        currentSeatingMode = 'group';
        displayTasks(); // 切換模式時，重新顯示工作清單
    });

    classroomSeatingRadio.addEventListener('change', () => {
        groupModeInputsDiv.classList.add('hidden');
        classroomModeInputsDiv.classList.remove('hidden');
        currentSeatingMode = 'classroom';
        displayTasks(); // 切換模式時，重新顯示工作清單
    });
    
    // 處理分組模式選擇
    const byGroupSizeRadio = document.getElementById('byGroupSize');
    const byGroupCountRadio = document.getElementById('byGroupCount');
    const groupSizeInputDiv = document.getElementById('groupSizeInput');
    const groupCountInputDiv = document.getElementById('groupCountInput');

    if (byGroupSizeRadio) {
        byGroupSizeRadio.addEventListener('change', () => {
            groupSizeInputDiv.classList.remove('hidden');
            groupCountInputDiv.classList.add('hidden');
        });
    }

    if (byGroupCountRadio) {
        byGroupCountRadio.addEventListener('change', () => {
            groupSizeInputDiv.classList.add('hidden');
            groupCountInputDiv.classList.remove('hidden');
        });
    }

    // 載入 html2canvas 和 xlsx
    const html2canvasScript = document.createElement('script');
    html2canvasScript.src = "https://html2canvas.hertzen.com/dist/html2canvas.min.js";
    document.head.appendChild(html2canvasScript);

    const xlsxScript = document.createElement('script');
    xlsxScript.src = "https://cdn.sheetjs.com/xlsx-0.20.1/package/dist/xlsx.full.min.js";
    document.head.appendChild(xlsxScript);
    
    // 顯示預設工作
    displayTasks();

    // 處理加減號按鈕的點擊事件
    document.querySelectorAll('.stepper-button').forEach(button => {
        button.addEventListener('click', () => {
            const targetInputId = button.dataset.target;
            const targetInput = document.getElementById(targetInputId);
            let currentValue = parseInt(targetInput.value);
            const minValue = parseInt(targetInput.min);

            if (button.classList.contains('plus')) {
                currentValue += 1;
            } else if (button.classList.contains('minus')) {
                if (currentValue > minValue) {
                    currentValue -= 1;
                }
            }
            targetInput.value = currentValue;
        });
    });
});

// 1. 處理資料並顯示所有學生
function processDataAndShowStudents() {
    const maleData = document.getElementById('maleData').value;
    const femaleData = document.getElementById('femaleData').value;
    
    const maleLines = maleData.split('\n').filter(line => line.trim() !== '');
    const femaleLines = femaleData.split('\n').filter(line => line.trim() !== '');

    students = [
        ...maleLines.map(line => {
            const parts = line.split(',');
            const studentId = parts[0] ? parseInt(parts[0].trim()) : null;
            const name = parts[1] ? parts[1].trim() : '';
            const score = parts[2] ? parseInt(parts[2].trim()) : null;
            return {
                id: studentId,
                name: name,
                gender: '男',
                score: score,
                assignedTasks: [],
                seatingId: null
            };
        }),
        ...femaleLines.map(line => {
            const parts = line.split(',');
            const studentId = parts[0] ? parseInt(parts[0].trim()) : null;
            const name = parts[1] ? parts[1].trim() : '';
            const score = parts[2] ? parseInt(parts[2].trim()) : null;
            return {
                id: studentId,
                name: name,
                gender: '女',
                score: score,
                assignedTasks: [],
                seatingId: null
            };
        })
    ];

    if (students.length === 0) {
        alert('請輸入學生名單！');
        return;
    }
    
    students.sort((a, b) => a.id - b.id);

    displayStudentList();
}

// 2. 顯示學生按鈕列表和分組按鈕
function displayStudentList() {
    const resultsDiv = document.getElementById('results');
    const studentListDiv = document.getElementById('studentList');
    
    studentListDiv.innerHTML = '';
    
    students.forEach(student => {
        const studentBtn = document.createElement('button');
        studentBtn.className = 'student-button';
        studentBtn.textContent = student.name;
        studentBtn.dataset.name = student.name;
        if (student.gender === '男') {
            studentBtn.classList.add('male-student-button');
        } else {
            studentBtn.classList.add('female-student-button');
        }
        studentListDiv.appendChild(studentBtn);
    });

    resultsDiv.style.display = 'block';
    document.getElementById('seatingChart').classList.add('hidden');
    document.getElementById('taskAssignment').classList.add('hidden');
    document.getElementById('downloadButtons').classList.add('hidden');
}

// 根據模式選擇分組
function groupStudents(mode) {
    if (students.length === 0) {
        alert('請先載入學生名單！');
        return;
    }

    const studentButtons = document.querySelectorAll('.student-button');
    studentButtons.forEach(btn => {
        btn.classList.add('moving');
    });

    setTimeout(() => {
        if (currentSeatingMode === 'group') {
            createGroupSeating(mode);
        } else if (currentSeatingMode === 'classroom') {
            createClassroomSeating(mode);
        }
        displaySeatingChart();
    }, 1000);
}

// 分組座位模式的資料建立
function createGroupSeating(mode) {
    let groupSize, numGroups;
    const studentCount = students.length;
    const groupMode = document.querySelector('input[name="groupMode"]:checked').value;

    if (groupMode === 'size') {
        groupSize = parseInt(document.getElementById('groupSize').value);
        if (isNaN(groupSize) || groupSize <= 0) {
            alert('請輸入有效的分組人數！');
            return;
        }
        numGroups = Math.ceil(studentCount / groupSize);
    } else {
        numGroups = parseInt(document.getElementById('groupCount').value);
        if (isNaN(numGroups) || isNaN(numGroups) || numGroups <= 0) {
            alert('請輸入有效的分組數量！');
            return;
        }
    }
    
    const seatsPerGroup = 6;
    seatingDatabase = [];
    const positions = ['右上', '右中', '右下', '左上', '左中', '左下'];
    
    for (let g = 1; g <= numGroups; g++) {
        for (let s = 1; s <= seatsPerGroup; s++) {
            seatingDatabase.push({
                id: `G${g}-${s}`, 
                position: positions[s-1] || '',
                assignedStudent: null 
            });
        }
    }
    
    // **核心修改：根據模式選擇排序方式**
    let sortedStudents;

    if (mode === 'gender') {
        const maleStudents = students.filter(s => s.gender === '男');
        const femaleStudents = students.filter(s => s.gender === '女');
        
        sortedStudents = [];
        let maleIndex = 0;
        let femaleIndex = 0;
        let isMaleTurn = true;

        while (maleIndex < maleStudents.length || femaleIndex < femaleStudents.length) {
            if (isMaleTurn && maleIndex < maleStudents.length) {
                sortedStudents.push(maleStudents[maleIndex++]);
            } else if (!isMaleTurn && femaleIndex < femaleStudents.length) {
                sortedStudents.push(femaleStudents[femaleIndex++]);
            }
            isMaleTurn = !isMaleTurn;
        }

    } else if (mode === 'score') {
        // 先按成績降冪排序，再按性別
        sortedStudents = [...students].sort((a, b) => {
            const scoreA = a.score !== null ? a.score : -Infinity;
            const scoreB = b.score !== null ? b.score : -Infinity;
            if (scoreB !== scoreA) {
                return scoreB - scoreA;
            }
            return a.gender.localeCompare(b.gender);
        });
    } else { // 預設為 'random'
        sortedStudents = [...students].sort(() => Math.random() - 0.5);
    }
    
    // 將學生分派到座位
    let currentStudentIndex = 0;
    const studentsPerGroup = new Array(numGroups).fill(0);
    const studentCountInGroups = Math.floor(studentCount / numGroups);
    let extraStudents = studentCount % numGroups;
    for (let i = 0; i < numGroups; i++) {
        studentsPerGroup[i] = studentCountInGroups;
        if (extraStudents > 0) {
            studentsPerGroup[i]++;
            extraStudents--;
        }
    }
    
    let groupIndex = 0;
    let seatIndexInGroup = 0;
    for (let i = 0; i < sortedStudents.length; i++) {
        const student = sortedStudents[i];
        
        const seatId = `G${groupIndex + 1}-${seatIndexInGroup + 1}`;
        const seat = seatingDatabase.find(seat => seat.id === seatId);
        
        if (seat) {
            seat.assignedStudent = student;
            student.seatingId = seat.id;
        }

        seatIndexInGroup++;
        if (seatIndexInGroup >= studentsPerGroup[groupIndex]) {
            seatIndexInGroup = 0;
            groupIndex++;
        }
    }
}

// 教室座位模式的資料建立
function createClassroomSeating(mode) {
    const rowCount = parseInt(document.getElementById('rowCount').value);
    const colCount = parseInt(document.getElementById('colCount').value);

    if (isNaN(rowCount) || rowCount <= 0 || isNaN(colCount) || colCount <= 0) {
        alert('請輸入有效的排數和行數！');
        return;
    }
    
    const totalSeats = rowCount * colCount;
    seatingDatabase = [];
    for (let r = 1; r <= rowCount; r++) {
        for (let c = 1; c <= colCount; c++) {
            seatingDatabase.push({
                id: `R${r}-C${c}`,
                position: '',
                assignedStudent: null
            });
        }
    }

    let assignedStudents;
    
    if (mode === 'gender') {
        const maleStudents = students.filter(s => s.gender === '男');
        const femaleStudents = students.filter(s => s.gender === '女');
        
        assignedStudents = [];
        let maleIndex = 0;
        let femaleIndex = 0;
        let isMaleTurn = true;

        while (maleIndex < maleStudents.length || femaleIndex < femaleStudents.length) {
            if (isMaleTurn && maleIndex < maleStudents.length) {
                assignedStudents.push(maleStudents[maleIndex++]);
            } else if (!isMaleTurn && femaleIndex < femaleStudents.length) {
                assignedStudents.push(femaleStudents[femaleIndex++]);
            }
            isMaleTurn = !isMaleTurn;
        }

    } else { // 預設或隨機模式
        assignedStudents = [...students].sort(() => Math.random() - 0.5);
    }
    
    seatingDatabase.forEach((seat, index) => {
        if (assignedStudents[index]) {
            seat.assignedStudent = assignedStudents[index];
            assignedStudents[index].seatingId = seat.id;
        }
    });
}

// 4. 顯示座位表
function displaySeatingChart() {
    const seatingChartDiv = document.getElementById('seatingChart');
    const groupSeatingArea = document.getElementById('groupSeatingArea');
    const resultsDiv = document.getElementById('results');
    
    resultsDiv.style.display = 'none';
    seatingChartDiv.classList.remove('hidden');
    
    // 清除舊的排版，確保每次都重新設定
    groupSeatingArea.innerHTML = '';
    groupSeatingArea.className = '';
    groupSeatingArea.classList.add('seating-layout-container');

    const grade = document.getElementById('gradeInput').value.trim();
    const className = document.getElementById('classInput').value.trim();
    const seatingTitle = document.getElementById('seatingTitle');
    let titleText = '座位安排';
    if (grade && className) {
        titleText = `${grade}年${className}班 - 座位安排`;
    } else if (grade) {
        titleText = `${grade}年級 - 座位安排`;
    } else if (className) {
        titleText = `${className}班 - 座位安排`;
    }
    seatingTitle.textContent = titleText;

    if (currentSeatingMode === 'group') {
        seatingChartDiv.classList.remove('classroom-mode');
        groupSeatingArea.classList.add('group-layout');
        const numGroups = Math.max(...seatingDatabase.map(seat => parseInt(seat.id.split('-')[0].substring(1))));
        for (let i = 1; i <= numGroups; i++) {
            const groupDiv = document.createElement('div');
            groupDiv.className = 'group-seating';
            groupDiv.innerHTML = `<h3>第 ${i} 組</h3>
                                  <div class="seating-arrangement" data-group-index="${i}"></div>`;
            const seatingArrangement = groupDiv.querySelector('.seating-arrangement');
            const groupSeats = seatingDatabase.filter(seat => seat.id.startsWith(`G${i}-`));
            
            groupSeats.forEach(seat => {
                const seatDiv = createSeatDiv(seat);
                seatingArrangement.appendChild(seatDiv);
            });
            groupSeatingArea.appendChild(groupDiv);
        }
    } else { // classroom mode
        seatingChartDiv.classList.add('classroom-mode');
        groupSeatingArea.classList.add('classroom-layout');
        const colCount = parseInt(document.getElementById('colCount').value);
        groupSeatingArea.style.gridTemplateColumns = `repeat(${colCount}, 1fr)`;
        seatingDatabase.forEach(seat => {
            const seatDiv = createSeatDiv(seat);
            groupSeatingArea.appendChild(seatDiv);
        });
    }
}

function createSeatDiv(seat) {
    const seatDiv = document.createElement('div');
    seatDiv.className = 'seat';
    seatDiv.dataset.seatingId = seat.id;
    const student = seat.assignedStudent;
    if (student) {
        seatDiv.innerHTML = `<span class="student-name">${student.name}</span>
                             <span class="task-text">${student.assignedTasks.join(', ')}</span>`;
        updateStudentDisplay(student, seatDiv);
    } else {
        seatDiv.innerHTML = `<span class="student-name"></span>
                            <span class="task-text"></span>`;
        seatDiv.classList.add('empty-seat');
    }
    seatDiv.setAttribute('draggable', true);
    seatDiv.addEventListener('dragstart', handleDragStart);
    seatDiv.addEventListener('dragenter', handleDragEnter);
    seatDiv.addEventListener('dragover', handleDragOver);
    seatDiv.addEventListener('dragleave', handleDragLeave);
    seatDiv.addEventListener('drop', handleDrop);
    seatDiv.addEventListener('dragend', handleDragEnd);
    return seatDiv;
}


// 新增函式：確認座位後顯示分工區塊
function showTaskAssignment() {
    // 顯示分工區塊和下載按鈕
    document.getElementById('taskAssignment').classList.remove('hidden');
    document.getElementById('downloadButtons').classList.remove('hidden');

    // 根據模式隱藏或顯示 Excel 下載按鈕
    const downloadExcelButton = document.getElementById('downloadExcelButton');
    if (currentSeatingMode === 'classroom') {
        downloadExcelButton.classList.add('hidden');
    } else {
        downloadExcelButton.classList.remove('hidden');
    }

    reconnectStudentButtons();
}

// 5. 拖曳功能
function handleDragStart(e) {
    dragSrcSeatingId = this.dataset.seatingId;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', this.dataset.seatingId);
}

function handleDragOver(e) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    this.classList.add('drag-over');
}

function handleDragEnter(e) {
    e.preventDefault();
}

function handleDragLeave() {
    this.classList.remove('drag-over');
}

function handleDrop(e) {
    e.stopPropagation();
    this.classList.remove('drag-over');
    
    const dragTargetSeatingId = this.dataset.seatingId;
    
    if (dragSrcSeatingId !== dragTargetSeatingId) {
        const srcSeat = seatingDatabase.find(s => s.id === dragSrcSeatingId);
        const targetSeat = seatingDatabase.find(s => s.id === dragTargetSeatingId);
        
        if (srcSeat && targetSeat) {
            const tempStudent = srcSeat.assignedStudent;
            srcSeat.assignedStudent = targetSeat.assignedStudent;
            targetSeat.assignedStudent = tempStudent;

            if (srcSeat.assignedStudent) {
                // 修正了這裡的錯誤，原本是 src.id，現在是 srcSeat.id
                srcSeat.assignedStudent.seatingId = srcSeat.id;
            }
            if (targetSeat.assignedStudent) {
                targetSeat.assignedStudent.seatingId = targetSeat.id;
            }

            const srcSeatDiv = document.querySelector(`.seat[data-seating-id="${dragSrcSeatingId}"]`);
            const targetSeatDiv = document.querySelector(`.seat[data-seating-id="${dragTargetSeatingId}"]`);

            srcSeatDiv.classList.remove('assigned-task', 'teacher-task', 'leader-task', 'empty-seat', 'male-student', 'female-student');
            targetSeatDiv.classList.remove('assigned-task', 'teacher-task', 'leader-task', 'empty-seat', 'male-student', 'female-student');
            
            if (srcSeat.assignedStudent) {
                updateStudentDisplay(srcSeat.assignedStudent, srcSeatDiv);
            } else {
                srcSeatDiv.innerHTML = `<span class="student-name"></span><span class="task-text"></span>`;
                srcSeatDiv.classList.add('empty-seat');
            }

            if (targetSeat.assignedStudent) {
                updateStudentDisplay(targetSeat.assignedStudent, targetSeatDiv);
            } else {
                targetSeatDiv.innerHTML = `<span class="student-name"></span><span class="task-text"></span>`;
                targetSeatDiv.classList.add('empty-seat');
            }
        }
    }
}

function handleDragEnd() {
    const seats = document.querySelectorAll('.seat');
    seats.forEach(seat => seat.classList.remove('drag-over'));
    dragSrcSeatingId = null;
}

// 6. 工作分工功能
function addTask() {
    const newTaskInput = document.getElementById('newTask');
    const taskName = newTaskInput.value.trim();
    if (taskName) {
        if (currentSeatingMode === 'group') {
            groupTasks.push(taskName);
        } else {
            classroomTasks.push(taskName);
        }
        displayTasks();
        newTaskInput.value = '';
    }
}

function displayTasks() {
    const taskListDiv = document.getElementById('taskList');
    taskListDiv.innerHTML = '';
    
    // 根據模式選擇正確的任務列表
    const tasksToShow = (currentSeatingMode === 'group') ? groupTasks : classroomTasks;
    
    tasksToShow.forEach(task => {
        const taskBtn = document.createElement('button');
        taskBtn.className = 'task-button';
        taskBtn.textContent = task;
        taskBtn.onclick = () => selectTask(task);
        taskListDiv.appendChild(taskBtn);
    });
}

function selectTask(taskName) {
    selectedTask = taskName;
    const taskButtons = document.querySelectorAll('.task-button');
    taskButtons.forEach(btn => {
        if (btn.textContent === taskName) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });
    
    const taskStudentsDiv = document.getElementById('taskStudents');
    taskStudentsDiv.innerHTML = `<h3>為「${taskName}」指派學生</h3>
                                <p>請點擊座位表上的學生姓名來指派工作。再次點擊可取消。</p>`;
    reconnectStudentButtons();
}

function selectStudentForTask(student) {
    if (!selectedTask) {
        alert('請先選擇一個工作項目！');
        return;
    }
    
    const taskIndex = student.assignedTasks.indexOf(selectedTask);
    
    if (taskIndex > -1) {
        student.assignedTasks.splice(taskIndex, 1);
    } else {
        student.assignedTasks.push(selectedTask);
    }
    
    const studentSeats = document.querySelectorAll(`.seat`);
    studentSeats.forEach(seat => {
        const seatObj = seatingDatabase.find(s => s.id === seat.dataset.seatingId);
        if (seatObj && seatObj.assignedStudent && seatObj.assignedStudent.name === student.name) {
             updateStudentDisplay(seatObj.assignedStudent, seat);
        }
    });
}

function reconnectStudentButtons() {
    const studentSeats = document.querySelectorAll('.seat');
    studentSeats.forEach(btn => {
        btn.onclick = () => {
            const seatObj = seatingDatabase.find(s => s.id === btn.dataset.seatingId);
            if (seatObj && seatObj.assignedStudent) {
                selectStudentForTask(seatObj.assignedStudent);
            }
        };
    });
}

function updateStudentDisplay(student, seatDiv) {
    seatDiv.classList.remove('assigned-task', 'teacher-task', 'leader-task', 'empty-seat', 'male-student', 'female-student');
    
    const studentNameSpan = seatDiv.querySelector('.student-name');
    const taskTextSpan = seatDiv.querySelector('.task-text');
    
    if (!studentNameSpan) {
        seatDiv.innerHTML = `<span class="student-name"></span><span class="task-text"></span>`;
    }

    if (student.gender === '男') {
        seatDiv.classList.add('male-student');
    } else if (student.gender === '女') {
        seatDiv.classList.add('female-student');
    }

    seatDiv.querySelector('.student-name').textContent = student.name;
    
    if (student.assignedTasks.length > 0) {
        seatDiv.querySelector('.task-text').textContent = student.assignedTasks.join(', ');
        
        if (student.assignedTasks.includes('小老師')) {
            seatDiv.classList.add('teacher-task');
        } else if (student.assignedTasks.includes('組長')) {
            seatDiv.classList.add('leader-task');
        } else {
            seatDiv.classList.add('assigned-task');
        }
    } else {
        seatDiv.querySelector('.task-text').textContent = '';
    }
}


// 7. 下載功能
function downloadSeatingChart() {
    const chart = document.getElementById('groupSeatingArea');
    if (!chart) {
        alert('沒有可以下載的座位表！');
        return;
    }

    const grade = document.getElementById('gradeInput').value.trim();
    const className = document.getElementById('classInput').value.trim();
    const fileNamePrefix = (grade || className) ? `${grade}年${className}班` : '生活科技';
    const fileName = `${fileNamePrefix}座位表.jpg`;

    const originalScrollY = window.scrollY;
    const originalWidth = chart.style.width;
    const originalHeight = chart.style.height;

    chart.style.width = chart.scrollWidth + 'px';
    chart.style.height = 'auto';

    html2canvas(chart, { 
        scale: 2,
        backgroundColor: '#fff9e6'
    }).then(canvas => {
        const link = document.createElement('a');
        link.href = canvas.toDataURL('image/jpeg');
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        chart.style.width = originalWidth;
        chart.style.height = originalHeight;
        window.scrollTo(0, originalScrollY);
    }).catch(err => {
        console.error("下載失敗: ", err);
        alert('下載座位表時發生錯誤！');
    });
}

// 8. 下載 Excel 表格功能
function downloadExcel() {
    const grade = document.getElementById('gradeInput').value.trim();
    const className = document.getElementById('classInput').value.trim();
    const fileNamePrefix = (grade || className) ? `${grade}年${className}班` : '生活科技';
    const fileName = `${fileNamePrefix}分組名單.xlsx`;
    
    // 重新定義表頭，依照您要求的順序
    const data = [
        ['座號', '姓名', '組別', '座位', '成績', '分工']
    ];

    seatingDatabase.forEach(seat => {
        if (seat.assignedStudent) {
            const student = seat.assignedStudent;
            // 從座位編號中解析出組別和座位
            const seatingParts = student.seatingId.split('-');
            const groupNumber = seatingParts[0].replace('G', ''); // 移除 'G'
            const seatNumber = seatingParts[1];
            
            // 將組別和座位合併成一個欄位
            const combinedSeat = `${groupNumber}-${seatNumber}`;

            data.push([
                student.id,
                student.name,
                groupNumber,
                combinedSeat,
                student.score,
                student.assignedTasks.join(', ')
            ]);
        }
    });

    const worksheet = XLSX.utils.aoa_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, '分組名單');
    
    const max_width = data.reduce((w, row) => Math.max(w, row.map(cell => (cell + "").length).reduce((w, len) => Math.max(w, len), 0)), 10);
    worksheet["!cols"] = [{ wch: max_width }];

    XLSX.writeFile(workbook, fileName);
}
